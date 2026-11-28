import { query, withTransaction } from '../../db/pool.js';
import { HttpError } from '../../utils/errors.js';

const LAB_SELECT = `
  SELECT
    l.id,
    l.test_name AS "testName",
    l.priority,
    l.status,
    l.result,
    l.observations,
    l.requested_at AS "requestedAt",
    l.completed_at AS "completedAt",
    l.patient_id AS "patientId",
    p.medical_record_number AS "medicalRecordNumber",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.birth_date AS "birthDate",
    l.episode_id AS "episodeId",
    e.episode_number AS "episodeNumber",
    l.requested_by AS "requestedById",
    ru.full_name AS "requestedByName",
    l.completed_by AS "completedById",
    cu.full_name AS "completedByName"
  FROM lab_requests l
  JOIN patients p ON p.id = l.patient_id
  LEFT JOIN episodes e ON e.id = l.episode_id
  LEFT JOIN users ru ON ru.id = l.requested_by
  LEFT JOIN users cu ON cu.id = l.completed_by
`;

export async function listLabRequests({ status, patientId } = {}) {
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`l.status = $${values.length}`);
  }
  if (patientId) {
    values.push(patientId);
    conditions.push(`l.patient_id = $${values.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `${LAB_SELECT} ${where}
     ORDER BY
       CASE l.status WHEN 'pendiente' THEN 1 WHEN 'en_proceso' THEN 2 ELSE 3 END,
       CASE l.priority WHEN 'urgente' THEN 1 ELSE 2 END,
       l.requested_at DESC`,
    values,
  );
  return rows;
}

export async function getLabRequestById(id) {
  const { rows } = await query(`${LAB_SELECT} WHERE l.id = $1`, [id]);
  return rows[0] || null;
}

export async function createLabRequest({
  patientId,
  episodeId,
  testName,
  priority,
  observations,
  userId,
}) {
  return withTransaction(async (client) => {
    const { rows: patients } = await client.query(
      'SELECT id FROM patients WHERE id = $1',
      [patientId],
    );
    if (!patients[0]) throw new HttpError(404, 'Paciente no encontrado.');

    if (episodeId) {
      const { rows: episodes } = await client.query(
        'SELECT id, patient_id FROM episodes WHERE id = $1',
        [episodeId],
      );
      if (!episodes[0]) throw new HttpError(404, 'Episodio no encontrado.');
      if (episodes[0].patient_id !== patientId) {
        throw new HttpError(400, 'El episodio no pertenece al paciente seleccionado.');
      }
    }

    const { rows } = await client.query(
      `INSERT INTO lab_requests
        (patient_id, episode_id, requested_by, test_name, priority, observations)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [patientId, episodeId || null, userId, testName, priority, observations],
    );

    const { rows: created } = await client.query(`${LAB_SELECT} WHERE l.id = $1`, [
      rows[0].id,
    ]);
    return created[0];
  });
}

export async function updateLabRequest({ id, status, result, observations, userId }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id, status, result FROM lab_requests WHERE id = $1 FOR UPDATE',
      [id],
    );
    const current = rows[0];
    if (!current) throw new HttpError(404, 'Solicitud de laboratorio no encontrada.');

    const nextStatus = status || current.status;
    if (nextStatus === 'completado' && !result && !current.result) {
      throw new HttpError(409, 'Para completar la solicitud debes registrar un resultado.');
    }

    await client.query(
      `UPDATE lab_requests
       SET status = $2,
           result = COALESCE($3, result),
           observations = COALESCE($4, observations),
           completed_at = CASE WHEN $2 = 'completado' THEN NOW() ELSE completed_at END,
           completed_by = CASE WHEN $2 = 'completado' THEN $5 ELSE completed_by END
       WHERE id = $1`,
      [id, nextStatus, result, observations, userId],
    );

    const { rows: updated } = await client.query(`${LAB_SELECT} WHERE l.id = $1`, [
      id,
    ]);
    return updated[0];
  });
}
