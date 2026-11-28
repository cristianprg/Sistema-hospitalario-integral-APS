import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { asyncHandler } from '../../utils/errors.js';
import { createNotification } from '../../utils/notifications.js';
import { optionalText, requireId, requireText } from '../../utils/validation.js';
import {
  admitPatient,
  dischargeHospitalization,
  getBedBoard,
  transferHospitalization,
} from './hospitalization.service.js';

const router = Router();
const ADMISSION_ROLES = ['admin', 'admisiones'];

router.get(
  '/board',
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json(await getBedBoard());
  }),
);

router.post(
  '/admit',
  requireAuth,
  requireRole(...ADMISSION_ROLES),
  asyncHandler(async (req, res) => {
    const patientId = requireId(req.body.patientId, 'paciente');
    const bedId = requireId(req.body.bedId, 'cama');
    const reason = requireText(req.body.reason, 'motivo de hospitalización', {
      max: 500,
    });
    const notes = optionalText(req.body.notes, 'observaciones', { max: 1000 });

    const hospitalization = await admitPatient({
      patientId,
      bedId,
      reason,
      notes,
      userId: req.user.id,
    });
    await recordAudit({
      user: req.user,
      action: 'Hospitalizó paciente',
      module: 'hospitalización',
      resource: 'hospitalization',
      resourceId: hospitalization.id,
      detail: `${hospitalization.patientName} · cama ${hospitalization.bedCode}`,
    });
    res.status(201).json(hospitalization);
  }),
);

router.post(
  '/:id/transfer',
  requireAuth,
  requireRole(...ADMISSION_ROLES),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const bedId = requireId(req.body.bedId, 'cama');
    const hospitalization = await transferHospitalization({ id, bedId });
    await recordAudit({
      user: req.user,
      action: 'Trasladó paciente hospitalizado',
      module: 'hospitalización',
      resource: 'hospitalization',
      resourceId: hospitalization.id,
      detail: `${hospitalization.patientName} → cama ${hospitalization.bedCode}`,
    });
    res.json(hospitalization);
  }),
);

router.post(
  '/:id/discharge',
  requireAuth,
  requireRole('admin', 'admisiones', 'medico'),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const hospitalization = await dischargeHospitalization({
      id,
      userId: req.user.id,
    });
    await recordAudit({
      user: req.user,
      action: 'Registró alta hospitalaria',
      module: 'hospitalización',
      resource: 'hospitalization',
      resourceId: hospitalization.id,
      detail: `${hospitalization.patientName} · cama ${hospitalization.bedCode}`,
    });
    await createNotification({
      title: 'Alta hospitalaria registrada',
      message: `${hospitalization.patientName} recibió el alta. La cama ${hospitalization.bedCode} quedó disponible.`,
      type: 'info',
      module: 'hospitalización',
      link: '/hospitalizacion',
    });
    res.json(hospitalization);
  }),
);

export default router;
