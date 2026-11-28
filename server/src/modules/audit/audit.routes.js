import { Router } from 'express';
import { query } from '../../db/pool.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 150, 1), 500);
    const { rows } = await query(
      `SELECT
         a.id,
         a.user_id AS "userId",
         a.username,
         a.action,
         a.module,
         a.resource,
         a.resource_id AS "resourceId",
         a.detail,
         a.created_at AS "createdAt",
         u.full_name AS "userFullName"
       FROM audit_log a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC
       LIMIT $1`,
      [limit],
    );
    res.json(rows);
  }),
);

export default router;
