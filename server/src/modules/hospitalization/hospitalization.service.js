import { query, withTransaction } from '../../db/pool.js';
import { HttpError } from '../../utils/errors.js';
import { calculateAge } from '../../utils/formatters.js';

const BED_SELECT = `
  SELECT
    b.id,
    b.code,
    b.status,
    r.id AS "roomId",
    r.name AS "roomName",
    r.floor,
    h.id AS "hospitalizationId",
    h.patient_id AS "patientId",
    h.episode_id AS "episodeId",
    h.reason,
    h.admitted_at AS "admittedAt",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.medical_record_number AS "medicalRecordNumber",
    p.birth_date AS "birthDate",
    p.sex,
    e.episode_number AS "episodeNumber"
  FROM beds b
  JOIN rooms r ON r.id = b.room_id
  LEFT JOIN hospitalizations h
    ON h.bed_id = b.id AND h.status = 'activa'
  LEFT JOIN patients p ON p.id = h.patient_id
  LEFT JOIN episodes e ON e.id = h.episode_id
`;

const HOSPITALIZATION_SELECT = `
  SELECT
    h.id,
    h.patient_id AS "patientId",
    h.episode_id AS "episodeId",
    h.bed_id AS "bedId",
    h.status,
    h.reason,
    h.notes,
    h.admitted_at AS "admittedAt",
    h.discharged_at AS "dischargedAt",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.medical_record_number AS "medicalRecordNumber",
    p.birth_date AS "birthDate",
    p.sex,
    e.episode_number AS "episodeNumber",
    b.code AS "bedCode",
    r.id AS "roomId",
    r.name AS "roomName",
    r.floor,
    cu.full_name AS "createdByName",
    du.full_name AS "dischargedByName"
  FROM hospitalizations h
  JOIN patients p ON p.id = h.patient_id
  JOIN episodes e ON e.id = h.episode_id
  JOIN beds b ON b.id = h.bed_id
  JOIN rooms r ON r.id = b.room_id
  LEFT JOIN users cu ON cu.id = h.created_by
  LEFT JOIN users du ON du.id = h.discharged_by
`;

function decorateBed(row) {
  return {
    ...row,
    patientAge: row.birthDate ? calculateAge(row.birthDate) : null,
    patientName: row.firstName ? `${row.firstName} ${row.lastName}` : null,
  };
}

function decorateHospitalization(row) {
  if (!row) return null;
  return {
    ...row,
    patientAge: calculateAge(row.birthDate),
    patientName: `${row.firstName} ${row.lastName}`,
  };
}

export async function getBedBoard() {
  const { rows } = await query(
    `${BED_SELECT} ORDER BY r.floor NULLS LAST, r.name, b.code`,
  );

  const roomMap = new Map();
  for (const row of rows) {
    if (!roomMap.has(row.roomId)) {
      roomMap.set(row.roomId, {
        id: row.roomId,
        name: row.roomName,
        floor: row.floor,
        beds: [],
      });
    }
    roomMap.get(row.roomId).beds.push(decorateBed(row));
  }

  const rooms = Array.from(roomMap.values());
  const beds = rooms.flatMap((room) => room.beds);
  const active = beds
    .filter((bed) => bed.hospitalizationId)
    .map((bed) => ({
      id: bed.hospitalizationId,
      patientId: bed.patientId,
      patientName: bed.patientName,
      medicalRecordNumber: bed.medicalRecordNumber,
      patientAge: bed.patientAge,
      sex: bed.sex,
      episodeId: bed.episodeId,
      episodeNumber: bed.episodeNumber,
      bedId: bed.id,
      bedCode: bed.code,
      roomId: bed.roomId,
      roomName: bed.roomName,
      floor: bed.floor,
      reason: bed.reason,
      admittedAt: bed.admittedAt,
    }));

  return {
    rooms,
    active,
    stats: {
      totalBeds: beds.length,
      availableBeds: beds.filter((bed) => bed.status === 'disponible').length,
      occupiedBeds: beds.filter((bed) => bed.status === 'ocupada').length,
    },
  };
}

export async function getHospitalizationById(id, executor = null) {
  const runner = executor || { query };
  const { rows } = await runner.query(
    `${HOSPITALIZATION_SELECT} WHERE h.id = $1`,
    [id],
  );
  return decorateHospitalization(rows[0] || null);
}

export async function admitPatient({ patientId, bedId, reason, notes, userId }) {
  return withTransaction(async (client) => {
    const { rows: bedRows } = await client.query(
      `SELECT b.id, b.code, b.status, r.name AS "roomName"
       FROM beds b
       JOIN rooms r ON r.id = b.room_id
       WHERE b.id = $1
       FOR UPDATE OF b`,
      [bedId],
    );
    const bed = bedRows[0];
    if (!bed) throw new HttpError(404, 'Cama no encontrada.');
    if (bed.status !== 'disponible') {
      throw new HttpError(409, `La cama ${bed.code} ya está ocupada.`);
    }

    const { rows: patientRows } = await client.query(
      'SELECT id FROM patients WHERE id = $1 FOR UPDATE',
      [patientId],
    );
    if (!patientRows[0]) throw new HttpError(404, 'Paciente no encontrado.');

    const { rows: activeRows } = await client.query(
      `SELECT id FROM hospitalizations
       WHERE patient_id = $1 AND status = 'activa'`,
      [patientId],
    );
    if (activeRows[0]) {
      throw new HttpError(409, 'El paciente ya tiene una hospitalización activa.');
    }

    const { rows: episodeRows } = await client.query(
      `INSERT INTO episodes (patient_id, type, reason, created_by)
       VALUES ($1, 'hospitalizacion', $2, $3)
       RETURNING id`,
      [patientId, reason, userId],
    );

    const { rows: createdRows } = await client.query(
      `INSERT INTO hospitalizations
        (patient_id, episode_id, bed_id, reason, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [patientId, episodeRows[0].id, bedId, reason, notes, userId],
    );

    await client.query("UPDATE beds SET status = 'ocupada' WHERE id = $1", [
      bedId,
    ]);

    return getHospitalizationById(createdRows[0].id, client);
  });
}

export async function transferHospitalization({ id, bedId }) {
  return withTransaction(async (client) => {
    const { rows: hospitalizationRows } = await client.query(
      `SELECT id, bed_id, status FROM hospitalizations WHERE id = $1 FOR UPDATE`,
      [id],
    );
    const hospitalization = hospitalizationRows[0];
    if (!hospitalization) {
      throw new HttpError(404, 'Hospitalización no encontrada.');
    }
    if (hospitalization.status !== 'activa') {
      throw new HttpError(409, 'La hospitalización ya fue finalizada.');
    }
    if (hospitalization.bed_id === bedId) {
      throw new HttpError(409, 'El paciente ya está en esa cama.');
    }

    // Bloquea ambas camas en orden de id para evitar interbloqueos entre
    // traslados simultáneos.
    const bedIds = [hospitalization.bed_id, bedId].sort((a, b) => a - b);
    const { rows: bedRows } = await client.query(
      `SELECT id, code, status FROM beds WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE`,
      [bedIds],
    );
    const targetBed = bedRows.find((bed) => bed.id === bedId);
    if (!targetBed) throw new HttpError(404, 'Cama no encontrada.');
    if (targetBed.status !== 'disponible') {
      throw new HttpError(409, `La cama ${targetBed.code} ya está ocupada.`);
    }

    await client.query("UPDATE beds SET status = 'disponible' WHERE id = $1", [
      hospitalization.bed_id,
    ]);
    await client.query("UPDATE beds SET status = 'ocupada' WHERE id = $1", [
      bedId,
    ]);
    await client.query('UPDATE hospitalizations SET bed_id = $2 WHERE id = $1', [
      id,
      bedId,
    ]);

    return getHospitalizationById(id, client);
  });
}

export async function dischargeHospitalization({ id, userId }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, bed_id, episode_id, status
       FROM hospitalizations
       WHERE id = $1
       FOR UPDATE`,
      [id],
    );
    const hospitalization = rows[0];
    if (!hospitalization) {
      throw new HttpError(404, 'Hospitalización no encontrada.');
    }
    if (hospitalization.status !== 'activa') {
      throw new HttpError(409, 'La hospitalización ya fue finalizada.');
    }

    await client.query(
      `UPDATE hospitalizations
       SET status = 'alta', discharged_at = NOW(), discharged_by = $2
       WHERE id = $1`,
      [id, userId],
    );
    await client.query("UPDATE beds SET status = 'disponible' WHERE id = $1", [
      hospitalization.bed_id,
    ]);
    await client.query(
      `UPDATE episodes
       SET status = 'cerrado', closed_at = NOW()
       WHERE id = $1 AND status = 'abierto'`,
      [hospitalization.episode_id],
    );

    return getHospitalizationById(id, client);
  });
}
