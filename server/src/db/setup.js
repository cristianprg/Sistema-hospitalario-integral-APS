import pg from 'pg';
import { env } from '../config/env.js';
import { initializeDatabase } from './init.js';
import { pool } from './pool.js';

const { Client } = pg;

async function assertDatabaseExists() {
  const client = new Client({ connectionString: env.databaseUrl });
  try {
    await client.connect();
    await client.end();
    return;
  } catch (error) {
    await client.end().catch(() => {});
    if (error.code !== '3D000') throw error;
  }

  const url = new URL(env.databaseUrl);
  const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  url.pathname = '/postgres';

  const admin = new Client({ connectionString: url.toString() });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${databaseName.replace(/"/g, '""')}"`);
    console.log(`[db] Base de datos "${databaseName}" creada.`);
  } finally {
    await admin.end();
  }
}

async function main() {
  try {
    await assertDatabaseExists();
    const seeded = await initializeDatabase();
    console.log('[db] Esquema verificado correctamente.');
    if (seeded.usersSeeded || seeded.clinicalSeeded) {
      console.log('[db] Datos ficticios de demostración cargados.');
    }
    console.log('[db] Listo. Usuarios demo: admin/admin123 | admisiones/admisiones123 | medico/medico123 | urgencias/urgencias123');
  } catch (error) {
    console.error('\n[db] No se pudo preparar la base de datos.');
    console.error(`[db] Detalle: ${error.message}`);
    console.error('[db] Verifica PostgreSQL y DATABASE_URL. También puedes ejecutar: docker compose up -d db\n');
    process.exitCode = 1;
  } finally {
    await pool.end().catch(() => {});
  }
}

main();
