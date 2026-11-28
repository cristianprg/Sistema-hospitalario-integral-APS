import { query, withTransaction } from '../../db/pool.js';
import { HttpError } from '../../utils/errors.js';

const MEDICATION_SELECT = `
  SELECT
    m.id,
    m.name,
    m.presentation,
    m.unit,
    m.stock,
    m.min_stock AS "minStock",
    m.active,
    m.created_at AS "createdAt",
    m.updated_at AS "updatedAt",
    (m.stock <= m.min_stock) AS "lowStock"
  FROM medications m
`;

const MOVEMENT_SELECT = `
  SELECT
    mv.id,
    mv.type,
    mv.quantity,
    mv.reason,
    mv.created_at AS "createdAt",
    mv.medication_id AS "medicationId",
    m.name AS "medicationName",
    m.unit,
    mv.patient_id AS "patientId",
    p.first_name AS "firstName",
    p.last_name AS "lastName",
    p.medical_record_number AS "medicalRecordNumber",
    mv.created_by AS "createdById",
    u.full_name AS "createdByName"
  FROM medication_movements mv
  JOIN medications m ON m.id = mv.medication_id
  LEFT JOIN patients p ON p.id = mv.patient_id
  LEFT JOIN users u ON u.id = mv.created_by
`;

export async function listMedications() {
  const { rows } = await query(`${MEDICATION_SELECT} ORDER BY m.name`);
  return rows;
}

export async function listMedicationMovements({ limit = 50 } = {}) {
  const { rows } = await query(
    `${MOVEMENT_SELECT} ORDER BY mv.created_at DESC LIMIT $1`,
    [limit],
  );
  return rows;
}

export async function createMedication({
  name,
  presentation,
  unit,
  stock,
  minStock,
}) {
  const { rows } = await query(
    `INSERT INTO medications (name, presentation, unit, stock, min_stock)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [name, presentation, unit, stock, minStock],
  );
  const { rows: created } = await query(`${MEDICATION_SELECT} WHERE m.id = $1`, [
    rows[0].id,
  ]);
  return created[0];
}

export async function registerMedicationMovement({
  medicationId,
  type,
  quantity,
  reason,
  patientId,
  userId,
}) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, name, unit, stock, min_stock AS "minStock"
       FROM medications
       WHERE id = $1 AND active = TRUE
       FOR UPDATE`,
      [medicationId],
    );
    const medication = rows[0];
    if (!medication) throw new HttpError(404, 'Medicamento no encontrado.');

    if (type === 'salida' && medication.stock < quantity) {
      throw new HttpError(
        409,
        `Stock insuficiente de ${medication.name}. Disponible: ${medication.stock} ${medication.unit}.`,
      );
    }

    if (patientId) {
      const { rows: patients } = await client.query(
        'SELECT id FROM patients WHERE id = $1',
        [patientId],
      );
      if (!patients[0]) throw new HttpError(404, 'Paciente no encontrado.');
    }

    const delta = type === 'entrada' ? quantity : -quantity;
    await client.query(
      `UPDATE medications
       SET stock = stock + $2, updated_at = NOW()
       WHERE id = $1`,
      [medicationId, delta],
    );

    const { rows: movements } = await client.query(
      `INSERT INTO medication_movements
        (medication_id, patient_id, created_by, type, quantity, reason)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [medicationId, patientId || null, userId, type, quantity, reason],
    );

    const { rows: updated } = await client.query(
      `${MEDICATION_SELECT} WHERE m.id = $1`,
      [medicationId],
    );

    return { medication: updated[0], movementId: movements[0].id };
  });
}
