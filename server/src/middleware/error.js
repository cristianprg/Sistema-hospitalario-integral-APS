import { isProduction } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

function translateDatabaseError(error) {
  if (error.code === '23505') {
    if (error.constraint === 'patients_document_number_key') {
      return 'Ya existe un paciente registrado con ese documento.';
    }
    if (error.constraint === 'emergencies_episode_id_key') {
      return 'Ese episodio ya tiene una emergencia asociada.';
    }
    if (error.constraint === 'one_active_case_per_doctor') {
      return 'El médico seleccionado ya tiene una emergencia en atención.';
    }
    if (error.constraint === 'users_username_key') {
      return 'El nombre de usuario ya está en uso.';
    }
    return 'El registro ya existe.';
  }
  if (error.code === '23503') {
    return 'El registro está relacionado con información que no existe.';
  }
  if (error.code === '23514') {
    return 'Uno de los valores enviados no es válido.';
  }
  return null;
}

export function errorHandler(error, _req, res, _next) {
  const databaseMessage = translateDatabaseError(error);
  const status = error.status || (databaseMessage ? 409 : 500);
  const message =
    databaseMessage ||
    (status === 500 ? 'Ocurrió un error interno. Intenta nuevamente.' : error.message);

  if (status >= 500) {
    console.error('[api]', error);
  }

  res.status(status).json({
    error: message,
    ...(error.details ? { details: error.details } : {}),
    ...(!isProduction && status >= 500 ? { debug: error.message } : {}),
  });
}
