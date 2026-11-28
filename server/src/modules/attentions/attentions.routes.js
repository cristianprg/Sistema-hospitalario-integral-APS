import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { asyncHandler } from '../../utils/errors.js';
import { optionalText, requireId, requireText } from '../../utils/validation.js';
import { createAttention, listAttentions } from './attentions.service.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const patientId = req.query.patientId
      ? requireId(req.query.patientId, 'paciente')
      : undefined;
    const episodeId = req.query.episodeId
      ? requireId(req.query.episodeId, 'episodio')
      : undefined;

    res.json(await listAttentions({ patientId, episodeId }));
  }),
);

router.post(
  '/',
  requireAuth,
  requireRole('admin', 'medico'),
  asyncHandler(async (req, res) => {
    const patientId = requireId(req.body.patientId, 'paciente');
    const episodeId = requireId(req.body.episodeId, 'episodio');
    // Un médico solo puede registrar atenciones a su propio nombre; el
    // administrador puede indicar el médico responsable.
    const doctorId =
      req.user.role === 'medico'
        ? req.user.id
        : requireId(req.body.doctorId, 'médico');

    const diagnosis = requireText(req.body.diagnosis, 'diagnóstico', { max: 500 });
    const observations = optionalText(req.body.observations, 'observaciones', {
      max: 2000,
    });
    const orders = optionalText(req.body.orders, 'órdenes médicas', { max: 2000 });

    const attention = await createAttention({
      patientId,
      episodeId,
      doctorId,
      diagnosis,
      observations,
      orders,
    });
    await recordAudit({
      user: req.user,
      action: 'Registró atención médica',
      module: 'atenciones',
      resource: 'attention',
      resourceId: attention.id,
      detail: `${attention.firstName} ${attention.lastName} · ${attention.episodeNumber}`,
    });
    res.status(201).json(attention);
  }),
);

export default router;
