import { query } from '../../db/pool.js';
import { env } from '../../config/env.js';

export async function listDoctors(capacity = env.doctorCapacity) {
  const { rows } = await query(
    `SELECT
       u.id,
       u.full_name AS "fullName",
       u.specialty,
       COUNT(e.id) FILTER (WHERE e.status = 'en_atencion')::int AS "activeCases"
     FROM users u
     LEFT JOIN emergencies e
       ON e.assigned_doctor_id = u.id AND e.status = 'en_atencion'
     WHERE u.role = 'medico' AND u.active = TRUE
     GROUP BY u.id
     ORDER BY u.full_name`,
  );

  return rows.map((doctor) => ({
    ...doctor,
    activeCases: Number(doctor.activeCases),
    capacity,
    available: Number(doctor.activeCases) < capacity,
  }));
}
