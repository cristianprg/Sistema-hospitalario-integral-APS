import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { query } from '../../db/pool.js';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler, HttpError } from '../../utils/errors.js';
import { requireText } from '../../utils/validation.js';

const router = Router();

function serializeUser(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    role: row.role,
    specialty: row.specialty,
  };
}

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const username = requireText(req.body.username, 'usuario', { max: 60 }).toLowerCase();
    const password = requireText(req.body.password, 'contraseña', { max: 120 });

    const { rows } = await query(
      `SELECT id, username, password_hash AS "passwordHash", full_name AS "fullName",
              role, specialty
       FROM users
       WHERE LOWER(username) = $1 AND active = TRUE`,
      [username],
    );

    const user = rows[0];
    const validPassword = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !validPassword) {
      throw new HttpError(401, 'Usuario o contraseña incorrectos.');
    }

    const token = jwt.sign(
      {
        sub: user.id,
        username: user.username,
        role: user.role,
        fullName: user.fullName,
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn },
    );

    res.json({ token, user: serializeUser(user) });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, username, full_name AS "fullName", role, specialty
       FROM users
       WHERE id = $1 AND active = TRUE`,
      [req.user.id],
    );
    if (!rows[0]) throw new HttpError(401, 'La cuenta ya no está disponible.');
    res.json({ user: serializeUser(rows[0]) });
  }),
);

export default router;
