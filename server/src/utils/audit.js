import { query } from '../db/pool.js';

/**
 * Registra una acción en la auditoría básica del sistema.
 * Nunca interrumpe la operación principal: si la auditoría falla solo se
 * informa por consola.
 */
export async function recordAudit({
  user,
  action,
  module,
  resource = null,
  resourceId = null,
  detail = null,
}) {
  try {
    await query(
      `INSERT INTO audit_log
        (user_id, username, action, module, resource, resource_id, detail)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        user?.id ?? null,
        user?.username ?? 'sistema',
        action,
        module,
        resource,
        resourceId,
        detail,
      ],
    );
  } catch (error) {
    console.error('[audit] No se pudo registrar la acción:', error.message);
  }
}
