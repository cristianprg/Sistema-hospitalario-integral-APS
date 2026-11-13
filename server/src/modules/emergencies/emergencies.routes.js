import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';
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
    res.json(await changePriority(id, priority));
  }),
);

router.patch(
  '/:id/assign',
  requireAuth,
  requireRole(...CLINICAL_ROLES),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const doctorId = requireId(req.body.doctorId, 'médico');
    res.json(await assignDoctor(id, doctorId));
  }),
);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole(...CLINICAL_ROLES),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const status = requireEnum(req.body.status, STATUSES, 'estado');
    res.json(await changeStatus(id, status));
  }),
);

export default router;
