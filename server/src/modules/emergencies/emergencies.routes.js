import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { asyncHandler } from '../../utils/errors.js';
import { createNotification } from '../../utils/notifications.js';
import {
  optionalText,
  requireEnum,
  requireId,
  requireText,
} from '../../utils/validation.js';
import {
  assignDoctor,
  changePriority,
  changeStatus,
  createEmergency,
  listEmergencies,
} from './emergencies.service.js';

const router = Router();
const PRIORITIES = ['alta', 'media', 'baja'];
const STATUSES = ['en_espera', 'en_atencion', 'finalizada'];
const CLINICAL_ROLES = ['admin', 'urgencias', 'medico'];

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const status = req.query.status
      ? requireEnum(req.query.status, STATUSES, 'estado')
      : undefined;
    const priority = req.query.priority
      ? requireEnum(req.query.priority, PRIORITIES, 'prioridad')
      : undefined;

    res.json(await listEmergencies({ status, priority }));
  }),
);

router.post(
  '/',
  requireAuth,
  requireRole('admin', 'admisiones', 'urgencias'),
  asyncHandler(async (req, res) => {
    const patientId = requireId(req.body.patientId, 'paciente');
    const episodeId = req.body.episodeId
      ? requireId(req.body.episodeId, 'episodio')
      : null;
    const priority = requireEnum(req.body.priority, PRIORITIES, 'prioridad');
    const reason = requireText(req.body.reason, 'motivo de consulta', { max: 500 });
    const notes = optionalText(req.body.notes, 'observaciones', { max: 1000 });

    const emergency = await createEmergency({
      patientId,
      episodeId,
      priority,
      reason,
      notes,
      userId: req.user.id,
    });

    await recordAudit({
      user: req.user,
      action: 'Registró emergencia',
      module: 'urgencias',
      resource: 'emergency',
      resourceId: emergency.id,
      detail: `${emergency.firstName} ${emergency.lastName} · prioridad ${priority}`,
    });

    if (priority === 'alta') {
      await createNotification({
        title: 'Emergencia de alta prioridad',
        message: `${emergency.firstName} ${emergency.lastName}: ${reason}`,
        type: 'alerta',
        module: 'urgencias',
        link: '/urgencias',
      });
    }

    res.status(201).json(emergency);
  }),
);

router.patch(
  '/:id/priority',
  requireAuth,
  requireRole(...CLINICAL_ROLES),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const priority = requireEnum(req.body.priority, PRIORITIES, 'prioridad');
    const emergency = await changePriority(id, priority);
    await recordAudit({
      user: req.user,
      action: 'Reclasificó prioridad de emergencia',
      module: 'urgencias',
      resource: 'emergency',
      resourceId: emergency.id,
      detail: `${emergency.firstName} ${emergency.lastName} → ${priority}`,
    });
    res.json(emergency);
  }),
);

router.patch(
  '/:id/assign',
  requireAuth,
  requireRole(...CLINICAL_ROLES),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const doctorId = requireId(req.body.doctorId, 'médico');
    const emergency = await assignDoctor(id, doctorId);
    await recordAudit({
      user: req.user,
      action: 'Asignó médico a emergencia',
      module: 'urgencias',
      resource: 'emergency',
      resourceId: emergency.id,
      detail: `${emergency.firstName} ${emergency.lastName} → ${emergency.doctorName}`,
    });
    res.json(emergency);
  }),
);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole(...CLINICAL_ROLES),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const status = requireEnum(req.body.status, STATUSES, 'estado');
    const emergency = await changeStatus(id, status);
    await recordAudit({
      user: req.user,
      action: status === 'finalizada' ? 'Finalizó atención de emergencia' : 'Cambió estado de emergencia',
      module: 'urgencias',
      resource: 'emergency',
      resourceId: emergency.id,
      detail: `${emergency.firstName} ${emergency.lastName} → ${status}`,
    });
    if (status === 'finalizada') {
      await createNotification({
        title: 'Atención de urgencias finalizada',
        message: `${emergency.firstName} ${emergency.lastName} completó su atención. El médico quedó disponible.`,
        type: 'exito',
        module: 'urgencias',
        link: '/urgencias',
      });
    }
    res.json(emergency);
  }),
);

export default router;
