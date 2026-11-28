import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { asyncHandler, HttpError } from '../../utils/errors.js';
import { createNotification } from '../../utils/notifications.js';
import {
  optionalText,
  requireEnum,
  requireId,
  requireText,
} from '../../utils/validation.js';
import {
  createLabRequest,
  listLabRequests,
  updateLabRequest,
} from './lab.service.js';

const router = Router();
const LAB_STATUSES = ['pendiente', 'en_proceso', 'completado'];
const LAB_PRIORITIES = ['rutina', 'urgente'];

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const status = req.query.status
      ? requireEnum(req.query.status, LAB_STATUSES, 'estado')
      : undefined;
    const patientId = req.query.patientId
      ? requireId(req.query.patientId, 'paciente')
      : undefined;
    res.json(await listLabRequests({ status, patientId }));
  }),
);

router.post(
  '/',
  requireAuth,
  requireRole('admin', 'medico', 'urgencias'),
  asyncHandler(async (req, res) => {
    const patientId = requireId(req.body.patientId, 'paciente');
    const episodeId = req.body.episodeId
      ? requireId(req.body.episodeId, 'episodio')
      : null;
    const testName = requireText(req.body.testName, 'examen solicitado', {
      max: 150,
    });
    const priority = req.body.priority
      ? requireEnum(req.body.priority, LAB_PRIORITIES, 'prioridad')
      : 'rutina';
    const observations = optionalText(req.body.observations, 'observaciones', {
      max: 1000,
    });

    const request = await createLabRequest({
      patientId,
      episodeId,
      testName,
      priority,
      observations,
      userId: req.user.id,
    });

    await recordAudit({
      user: req.user,
      action: 'Solicitó examen de laboratorio',
      module: 'laboratorio',
      resource: 'lab_request',
      resourceId: request.id,
      detail: request.testName,
    });

    res.status(201).json(request);
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('admin', 'medico'),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const status = req.body.status
      ? requireEnum(req.body.status, LAB_STATUSES, 'estado')
      : undefined;
    const result = optionalText(req.body.result, 'resultado', { max: 2000 });
    const observations = optionalText(req.body.observations, 'observaciones', {
      max: 2000,
    });

    if (!status && !result && !observations) {
      throw new HttpError(400, 'Envía al menos un cambio para la solicitud.');
    }

    const updated = await updateLabRequest({
      id,
      status,
      result,
      observations,
      userId: req.user.id,
    });

    await recordAudit({
      user: req.user,
      action:
        updated.status === 'completado'
          ? 'Registró resultado de laboratorio'
          : 'Actualizó solicitud de laboratorio',
      module: 'laboratorio',
      resource: 'lab_request',
      resourceId: updated.id,
      detail: `${updated.testName} (${updated.status})`,
    });

    if (updated.status === 'completado') {
      await createNotification({
        title: 'Resultado de laboratorio disponible',
        message: `${updated.testName} de ${updated.firstName} ${updated.lastName}: ${updated.result}`,
        type: 'exito',
        module: 'laboratorio',
        link: '/laboratorio',
      });
    }

    res.json(updated);
  }),
);

export default router;
