import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Debes iniciar sesión para continuar.'));
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = {
      id: Number(payload.sub),
      username: payload.username,
      role: payload.role,
      fullName: payload.fullName,
    };
    return next();
  } catch {
    return next(new HttpError(401, 'Tu sesión expiró o no es válida.'));
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'No tienes permisos para realizar esta acción.'));
    }
    return next();
  };
}
