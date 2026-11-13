import { HttpError } from './errors.js';

export function requireText(value, field, { max = 255, min = 1 } = {}) {
  if (typeof value !== 'string' || value.trim().length < min) {
    throw new HttpError(400, `El campo "${field}" es obligatorio.`);
  }
  const clean = value.trim();
  if (clean.length > max) {
    throw new HttpError(400, `El campo "${field}" no puede superar ${max} caracteres.`);
  }
  return clean;
}

export function optionalText(value, field, { max = 255 } = {}) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, `El campo "${field}" no es válido.`);
  }
  const clean = value.trim();
  if (!clean) return null;
  if (clean.length > max) {
    throw new HttpError(400, `El campo "${field}" no puede superar ${max} caracteres.`);
  }
  return clean;
}

export function requireEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw new HttpError(
      400,
      `El campo "${field}" debe ser uno de: ${allowed.join(', ')}.`,
    );
  }
  return value;
}

export function requireId(value, field = 'id') {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `El campo "${field}" no es válido.`);
  }
  return parsed;
}

export function requireDate(value, field, { allowFuture = false } = {}) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, `El campo "${field}" debe tener formato AAAA-MM-DD.`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `El campo "${field}" no es una fecha válida.`);
  }
  if (!allowFuture && date.getTime() > Date.now()) {
    throw new HttpError(400, `El campo "${field}" no puede ser una fecha futura.`);
  }
  return value;
}

export function optionalEmail(value, field = 'email') {
  const clean = optionalText(value, field, { max: 160 });
  if (!clean) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    throw new HttpError(400, `El campo "${field}" no es un correo válido.`);
  }
  return clean;
}
