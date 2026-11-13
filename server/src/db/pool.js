import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

// Las columnas DATE (por ejemplo, fecha de nacimiento) se devuelven como
// cadenas AAAA-MM-DD para evitar desplazamientos de zona horaria.
pg.types.setTypeParser(1082, (value) => value);

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (error) => {
  console.error('[db] Error inesperado en el pool de PostgreSQL:', error.message);
});

export function query(text, params) {
  return pool.query(text, params);
}

/**
 * Ejecuta un bloque dentro de una transacción.
 * Se reutiliza en la asignación de recursos para poder extenderla en el Sprint 6.
 */
export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
