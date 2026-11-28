import { query } from '../db/pool.js';

/**
 * Crea una notificación interna. Es una ayuda de demostración: un fallo al
 * notificar no debe impedir la operación clínica principal.
 */
export async function createNotification({
  title,
  message,
  type = 'info',
  module = null,
  link = null,
}) {
  try {
    await query(
      `INSERT INTO notifications (title, message, type, module, link)
       VALUES ($1, $2, $3, $4, $5)`,
      [title, message, type, module, link],
    );
  } catch (error) {
    console.error('[notifications] No se pudo crear la notificación:', error.message);
  }
}
