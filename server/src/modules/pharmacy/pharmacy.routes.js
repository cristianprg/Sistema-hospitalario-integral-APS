import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { asyncHandler, HttpError } from '../../utils/errors.js';
import { createNotification } from '../../utils/notifications.js';
import { optionalText, requireEnum, requireId, requireText } from '../../utils/validation.js';
import {
  createMedication,
  listMedicationMovements,
  listMedications,
  registerMedicationMovement,
} from './pharmacy.service.js';

const router = Router();
const MOVEMENT_TYPES = ['entrada', 'salida'];

function requireStock(value, field) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new HttpError(400, `El campo "${field}" debe ser un entero mayor o igual a 0.`);
  }
  return parsed;
}

router.get(
  '/medications',
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json(await listMedications());
  }),
);

router.post(
  '/medications',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const name = requireText(req.body.name, 'nombre', { max: 120 });
    const presentation = optionalText(req.body.presentation, 'presentación', {
      max: 120,
    });
    const unit = optionalText(req.body.unit, 'unidad', { max: 30 }) || 'unidad';
    const stock = requireStock(req.body.stock ?? 0, 'stock inicial');
    const minStock = requireStock(req.body.minStock ?? 5, 'stock mínimo');

    const medication = await createMedication({
      name,
      presentation,
      unit,
      stock,
      minStock,
    });

    await recordAudit({
      user: req.user,
      action: 'Registró medicamento',
      module: 'farmacia',
      resource: 'medication',
      resourceId: medication.id,
      detail: medication.name,
    });

    res.status(201).json(medication);
  }),
);

router.get(
  '/movements',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = req.query.limit ? requireId(req.query.limit, 'límite') : 50;
    res.json(await listMedicationMovements({ limit: Math.min(limit, 200) }));
  }),
);

router.post(
  '/medications/:id/movements',
  requireAuth,
  requireRole('admin', 'medico'),
  asyncHandler(async (req, res) => {
    const medicationId = requireId(req.params.id, 'medicamento');
    const type = requireEnum(req.body.type, MOVEMENT_TYPES, 'tipo de movimiento');
    const quantity = requireId(req.body.quantity, 'cantidad');
    const reason = optionalText(req.body.reason, 'motivo', { max: 200 });
    const patientId = req.body.patientId
      ? requireId(req.body.patientId, 'paciente')
      : null;

    const { medication } = await registerMedicationMovement({
      medicationId,
      type,
      quantity,
      reason,
      patientId,
      userId: req.user.id,
    });

    await recordAudit({
      user: req.user,
      action: type === 'entrada' ? 'Registró entrada de medicamento' : 'Dispensó medicamento',
      module: 'farmacia',
      resource: 'medication',
      resourceId: medication.id,
      detail: `${medication.name}: ${type} de ${quantity} ${medication.unit}`,
    });

    if (medication.lowStock) {
      await createNotification({
        title: 'Inventario bajo',
        message: `${medication.name} quedó con ${medication.stock} ${medication.unit} (mínimo ${medication.minStock}).`,
        type: 'alerta',
        module: 'farmacia',
        link: '/farmacia',
      });
    }

    res.status(201).json(medication);
  }),
);

export default router;
