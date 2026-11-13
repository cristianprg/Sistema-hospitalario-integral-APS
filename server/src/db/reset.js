import { pool } from './pool.js';
import { initializeDatabase } from './init.js';

async function main() {
  try {
    console.log('[db] Eliminando datos y recreando el esquema...');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await initializeDatabase();
    console.log('[db] Base de datos reiniciada con datos ficticios.');
  } catch (error) {
    console.error('[db] Error al reiniciar la base de datos:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end().catch(() => {});
  }
}

main();
