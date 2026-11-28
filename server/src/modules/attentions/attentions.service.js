import { query } from '../../db/pool.js';
import { HttpError } from '../../utils/errors.js';

const ATTENTION_SELECT = `
  SELECT
    a.id,
    a.patient_id AS "patientId",
    a.episode_id AS "episodeId",
    a.doctor_id AS "doctorId",
    a.diagnosis,
    a.observations,
    a.orders,
    a.created_at AS "createdAt",
    u.full_name AS "doctorName",
    u.specialty AS "doctorSpecialty",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.medical_record_number AS "medicalRecordNumber",
    e.episode_number AS "episodeNumber",
    e.type AS "episodeType",
    e.status AS "episodeStatus"
  FROM medical_attentions a
  JOIN users u ON u.id = a.doctor_id
  JOIN patients p ON p.id = a.patient_id
  JOIN episodes e ON e.id = a.episode_id
`;

export async function listAttentions({ patientId, episodeId }) {
  const conditions = [];
  const values = [];

  if (patientId) {
    values.push(patientId);
    conditions.push(`a.patient_id = $${values.length}`);
  }
  if (episodeId) {
    values.push(episodeId);
    conditions.push(`a.episode_id = $${values.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `${ATTENTION_SELECT} ${where} ORDER BY a.created_at DESC`,
    values,
  );
  return rows;
}

export async function createAttention({
  patientId,
  episodeId,
  doctorId,
  diagnosis,
  observations,
  orders,
}) {
  const { rows: episodeRows } = await query(
    'SELECT id, patient_id, status FROM episodes WHERE id = $1',
    [episodeId],
  );
  const episode = episodeRows[0];
  if (!episode) throw new HttpError(404, 'Episodio no encontrado.');
  if (episode.patient_id !== patientId) {
    throw new HttpError(400, 'El episodio no pertenece al paciente seleccionado.');
  }
  if (episode.status !== 'abierto') {
    throw new HttpError(409, 'No se puede registrar una atención en un episodio cerrado.');
  }

  const { rows: doctorRows } = await query(
    `SELECT id FROM users
     WHERE id = $1 AND role = 'medico' AND active = TRUE`,
    [doctorId],
  );
  if (!doctorRows[0]) {
    throw new HttpError(404, 'Médico no encontrado o inactivo.');
  }

  const { rows } = await query(
    `INSERT INTO medical_attentions
      (patient_id, episode_id, doctor_id, diagnosis, observations, orders)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [patientId, episodeId, doctorId, diagnosis, observations, orders],
  );

  const { rows: created } = await query(
    `${ATTENTION_SELECT} WHERE a.id = $1`,
    [rows[0].id],
  );
  return created[0];
}
