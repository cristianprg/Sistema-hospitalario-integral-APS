import { env } from '../../config/env.js';
import { query, withTransaction } from '../../db/pool.js';
import { HttpError } from '../../utils/errors.js';
import { calculateAge } from '../../utils/formatters.js';

const EMERGENCY_SELECT = `
  SELECT
    em.id,
    em.priority,
    em.status,
    em.reason,
    em.notes,
    em.arrived_at AS "arrivedAt",
    em.assigned_at AS "assignedAt",
    em.finished_at AS "finishedAt",
    em.updated_at AS "updatedAt",
    em.patient_id AS "patientId",
    p.medical_record_number AS "medicalRecordNumber",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.birth_date AS "birthDate",
    p.document_number AS "documentNumber",
    p.sex,
    em.episode_id AS "episodeId",
    ep.episode_number AS "episodeNumber",
    em.assigned_doctor_id AS "assignedDoctorId",
    du.full_name AS "doctorName",
    du.specialty AS "doctorSpecialty",
    em.created_by AS "createdById",
    cu.full_name AS "createdByName"
  FROM emergencies em
  JOIN patients p ON p.id = em.patient_id
  JOIN episodes ep ON ep.id = em.episode_id
  LEFT JOIN users du ON du.id = em.assigned_doctor_id
  LEFT JOIN users cu ON cu.id = em.created_by
`;

const PRIORITY_ORDER = `
  CASE em.priority WHEN 'alta' THEN 1 WHEN 'media' THEN 2 ELSE 3 END,
  em.arrived_at ASC
`;

function decorate(row) {
  if (!row) return null;
  const arrived = new Date(row.arrivedAt);
  const end = row.finishedAt ? new Date(row.finishedAt) : new Date();
  return {
    ...row,
    patientAge: calculateAge(row.birthDate),
    waitMinutes: Math.max(0, Math.round((end.getTime() - arrived.getTime()) / 60000)),
  };
}

export async function listEmergencies({ status, priority } = {}) {
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`em.status = $${values.length}`);
  }
  if (priority) {
    values.push(priority);
    conditions.push(`em.priority = $${values.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `${EMERGENCY_SELECT} ${where} ORDER BY ${PRIORITY_ORDER}`,
    values,
  );
  return rows.map(decorate);
}

export async function getEmergencyById(id, executor = null) {
  const runner = executor || { query };
  const { rows } = await runner.query(`${EMERGENCY_SELECT} WHERE em.id = $1`, [id]);
  return decorate(rows[0] || null);
}

export async function createEmergency({
  patientId,
  episodeId,
  priority,
  reason,
  notes,
  userId,
}) {
  return withTransaction(async (client) => {
    const { rows: patientRows } = await client.query(
      'SELECT id FROM patients WHERE id = $1',
      [patientId],
    );
    if (!patientRows[0]) throw new HttpError(404, 'Paciente no encontrado.');

    let targetEpisodeId = episodeId;

    if (targetEpisodeId) {
      const { rows: episodes } = await client.query(
        'SELECT id, patient_id, status FROM episodes WHERE id = $1 FOR UPDATE',
        [targetEpisodeId],
      );
      const episode = episodes[0];
      if (!episode) throw new HttpError(404, 'Episodio no encontrado.');
      if (episode.patient_id !== patientId) {
        throw new HttpError(400, 'El episodio no pertenece al paciente seleccionado.');
      }
      if (episode.status !== 'abierto') {
        throw new HttpError(409, 'El episodio ya está cerrado.');
      }

      const { rows: existing } = await client.query(
        'SELECT id FROM emergencies WHERE episode_id = $1',
        [targetEpisodeId],
      );
      if (existing[0]) {
        throw new HttpError(409, 'Ese episodio ya tiene una emergencia registrada.');
      }
    } else {
      const { rows: createdEpisode } = await client.query(
        `INSERT INTO episodes (patient_id, type, reason, created_by)
         VALUES ($1, 'urgencia', $2, $3)
         RETURNING id`,
        [patientId, reason, userId],
      );
      targetEpisodeId = createdEpisode[0].id;
    }

    const { rows: created } = await client.query(
      `INSERT INTO emergencies
        (patient_id, episode_id, priority, reason, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [patientId, targetEpisodeId, priority, reason, notes, userId],
    );

    return getEmergencyById(created[0].id, client);
  });
}

export async function changePriority(id, priority) {
  const { rowCount } = await query(
    `UPDATE emergencies
     SET priority = $2, updated_at = NOW()
     WHERE id = $1 AND status <> 'finalizada'`,
    [id, priority],
  );

  if (rowCount === 0) {
    const { rows } = await query('SELECT status FROM emergencies WHERE id = $1', [id]);
    if (!rows[0]) throw new HttpError(404, 'Emergencia no encontrada.');
    throw new HttpError(409, 'No se puede reclasificar una emergencia finalizada.');
  }

  return getEmergencyById(id);
}

/**
 * Asignación de un recurso limitado (médico).
 *
 * La transacción bloquea la fila de la emergencia y la del médico antes de
 * contar sus casos activos. Esto serializa asignaciones concurrentes y evita
 * que dos solicitudes ocupen al mismo médico. El índice único parcial de la
 * tabla es una segunda barrera de seguridad. En el Sprint 6 esta capa puede
 * evolucionar a semáforos/colas sin cambiar la interfaz de la API.
 */
export async function assignDoctor(id, doctorId) {
  return withTransaction(async (client) => {
    const { rows: emergencies } = await client.query(
      'SELECT id, status FROM emergencies WHERE id = $1 FOR UPDATE',
      [id],
    );
    const emergency = emergencies[0];
    if (!emergency) throw new HttpError(404, 'Emergencia no encontrada.');
    if (emergency.status !== 'en_espera') {
      throw new HttpError(409, 'Solo se pueden asignar emergencias en espera.');
    }

    const { rows: doctors } = await client.query(
      `SELECT id, full_name AS "fullName"
       FROM users
       WHERE id = $1 AND role = 'medico' AND active = TRUE
       FOR UPDATE`,
      [doctorId],
    );
    const doctor = doctors[0];
    if (!doctor) throw new HttpError(404, 'Médico no encontrado o inactivo.');

    const { rows: activeRows } = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM emergencies
       WHERE assigned_doctor_id = $1 AND status = 'en_atencion'`,
      [doctorId],
    );

    if (activeRows[0].count >= env.doctorCapacity) {
      throw new HttpError(
        409,
        `${doctor.fullName} ya está atendiendo otra emergencia. Selecciona otro médico.`,
      );
    }

    await client.query(
      `UPDATE emergencies
       SET status = 'en_atencion',
           assigned_doctor_id = $2,
           assigned_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [id, doctorId],
    );

    return getEmergencyById(id, client);
  });
}

export async function changeStatus(id, nextStatus) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id, status, episode_id FROM emergencies WHERE id = $1 FOR UPDATE',
      [id],
    );
    const emergency = rows[0];
    if (!emergency) throw new HttpError(404, 'Emergencia no encontrada.');

    if (nextStatus === 'en_atencion') {
      throw new HttpError(
        409,
        'Para iniciar la atención debes asignar un médico disponible.',
      );
    }

    if (emergency.status !== 'en_atencion') {
      throw new HttpError(
        409,
        'Solo las emergencias en atención pueden cambiar a ese estado.',
      );
    }

    if (nextStatus === 'finalizada') {
      await client.query(
        `UPDATE emergencies
         SET status = 'finalizada', finished_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [id],
      );
      await client.query(
        `UPDATE episodes
         SET status = 'cerrado', closed_at = NOW()
         WHERE id = $1 AND status = 'abierto'`,
        [emergency.episode_id],
      );
    } else if (nextStatus === 'en_espera') {
      await client.query(
        `UPDATE emergencies
         SET status = 'en_espera',
             assigned_doctor_id = NULL,
             assigned_at = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [id],
      );
    }

    return getEmergencyById(id, client);
  });
}
