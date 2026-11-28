import { Router } from 'express';
import { query } from '../../db/pool.js';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler, HttpError } from '../../utils/errors.js';
import { requireId } from '../../utils/validation.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const unreadOnly = req.query.unread === '1';
    const { rows } = await query(
      `SELECT id, title, message, type, module, link,
              is_read AS "isRead", created_at AS "createdAt"
       FROM notifications
       ${unreadOnly ? 'WHERE is_read = FALSE' : ''}
       ORDER BY created_at DESC
       LIMIT 100`,
    );
    res.json(rows);
  }),
);

router.patch(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const { rows } = await query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = $1
       RETURNING id, title, message, type, module, link,
                 is_read AS "isRead", created_at AS "createdAt"`,
      [id],
    );
    if (!rows[0]) throw new HttpError(404, 'Notificación no encontrada.');
    res.json(rows[0]);
  }),
);

router.post(
  '/read-all',
  requireAuth,
  asyncHandler(async (_req, res) => {
    await query('UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE');
    res.json({ ok: true });
  }),
);

export default router;
