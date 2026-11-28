import { databaseTarget, env, isProduction } from './config/env.js';
import app from './app.js';
import { initializeDatabase } from './db/init.js';
import { pool } from './db/pool.js';

async function start() {
  try {
    const seeded = await initializeDatabase();
    if (
      seeded.usersSeeded ||
      seeded.clinicalSeeded ||
      seeded.hospitalizationSeeded ||
      seeded.operationalSeeded
    ) {
      console.log('[db] Datos ficticios de demostración cargados.');
    }
  } catch (error) {
    console.error('\n[api] No se pudo conectar a PostgreSQL.');
    console.error(`[api] Detalle: ${error.message}`);
    console.error(`[api] Servidor usado: ${databaseTarget()}`);
    console.error('[api] Verifica que PostgreSQL esté instalado y ejecutándose localmente.');
    console.error('[api] Revisa PGHOST / PGPORT / PGDATABASE / PGUSER / PGPASSWORD en .env');
    console.error('[api] Después ejecuta: npm run db:setup\n');
    process.exit(1);
  }

  if (isProduction && env.jwtSecret.includes('change')) {
    console.warn('[api] Advertencia: cambia JWT_SECRET antes de publicar la aplicación.');
  }

  const server = app.listen(env.port, () => {
    console.log(`[api] MediCore API escuchando en http://localhost:${env.port}`);
    console.log(`[api] Base de datos local: ${databaseTarget()}`);
    if (!isProduction) {
      console.log('[api] Usuarios demo: admin/admin123 | admisiones/admisiones123 | medico/medico123 | urgencias/urgencias123');
    }
  });

  const shutdown = async (signal) => {
    console.log(`\n[api] Cerrando servidor (${signal})...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
