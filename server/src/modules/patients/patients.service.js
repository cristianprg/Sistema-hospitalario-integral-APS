import { query } from '../../db/pool.js';
import { calculateAge, withPatientMeta } from '../../utils/formatters.js';

const PATIENT_SELECT = `
  SELECT
    p.id,
    p.medical_record_number AS "medicalRecordNumber",
    p.document_type AS "documentType",
    p.document_number AS "documentNumber",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.birth_date AS "birthDate",
    p.sex,
    p.phone,
    p.email,
    p.address,
    p.blood_type AS "bloodType",
    p.allergies,
    p.created_at AS "createdAt",
    p.updated_at AS "updatedAt",
    COALESCE(ep.open_episodes, 0)::int AS "openEpisodes",
    h.id AS "hospitalizationId",
    h.admitted_at AS "admittedAt",
    b.code AS "bedCode",
    r.name AS "roomName"
  FROM patients p
  LEFT JOIN (
    SELECT patient_id, COUNT(*)::int AS open_episodes
    FROM episodes
    WHERE status = 'abierto'
    GROUP BY patient_id
  ) ep ON ep.patient_id = p.id
  LEFT JOIN hospitalizations h
    ON h.patient_id = p.id AND h.status = 'activa'
  LEFT JOIN beds b ON b.id = h.bed_id
  LEFT JOIN rooms r ON r.id = b.room_id
`;

export async function listPatients({ search = '', limit = 200 } = {}) {
  const { rows } = await query(
    `${PATIENT_SELECT}
     WHERE ($1 = ''
        OR (p.first_name || ' ' || p.last_name) ILIKE '%' || $1 || '%'
        OR p.document_number ILIKE '%' || $1 || '%'
        OR p.medical_record_number ILIKE '%' || $1 || '%')
     ORDER BY p.created_at DESC
     LIMIT $2`,
    [search, limit],
  );
  return rows.map(withPatientMeta);
}

export async function getPatientById(id) {
  const { rows } = await query(`${PATIENT_SELECT} WHERE p.id = $1`, [id]);
  if (!rows[0]) return null;

  const { rows: episodes } = await query(
    `SELECT
       e.id,
       e.episode_number AS "episodeNumber",
       e.patient_id AS "patientId",
       e.type,
       e.reason,
       e.status,
       e.opened_at AS "openedAt",
       e.closed_at AS "closedAt",
       u.full_name AS "createdByName",
       em.id AS "emergencyId",
       em.priority AS "emergencyPriority",
       em.status AS "emergencyStatus"
     FROM episodes e
     LEFT JOIN users u ON u.id = e.created_by
     LEFT JOIN emergencies em ON em.episode_id = e.id
     WHERE e.patient_id = $1
     ORDER BY e.opened_at DESC`,
    [id],
  );

  return { ...withPatientMeta(rows[0]), episodes };
}

export async function getEpisodeById(id) {
  const { rows } = await query(
    `SELECT
       e.id,
       e.episode_number AS "episodeNumber",
       e.patient_id AS "patientId",
       e.type,
       e.reason,
       e.status,
       e.opened_at AS "openedAt",
       e.closed_at AS "closedAt",
       u.full_name AS "createdByName",
       em.id AS "emergencyId",
       em.priority AS "emergencyPriority",
       em.status AS "emergencyStatus"
     FROM episodes e
     LEFT JOIN users u ON u.id = e.created_by
     LEFT JOIN emergencies em ON em.episode_id = e.id
     WHERE e.id = $1`,
    [id],
  );
  return rows[0] || null;
}

export function emptyEpisodeFallback(episode) {
  return {
    ...episode,
    emergencyId: null,
    emergencyPriority: null,
    emergencyStatus: null,
  };
}

export function patientAge(birthDate) {
  return calculateAge(birthDate);
}
