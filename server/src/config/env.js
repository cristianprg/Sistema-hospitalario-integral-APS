import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');

// Variables de entorno: .env de la raíz y, opcionalmente, server/.env.
dotenv.config({ path: path.join(rootDir, '.env'), quiet: true });
dotenv.config({ path: path.join(rootDir, 'server', '.env'), quiet: true });

// Configuración de PostgreSQL local. Se puede definir por partes (PGHOST,
// PGPORT, PGDATABASE, PGUSER, PGPASSWORD) o con una URL completa.
// Se usa 127.0.0.1 y no "localhost" para evitar ambigüedades de IPv6.
const pg = {
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'medicore',
  user: process.env.PGUSER || 'medicore',
  password: process.env.PGPASSWORD || 'medicore',
};

function buildDatabaseUrl() {
  const user = encodeURIComponent(pg.user);
  const password = encodeURIComponent(pg.password);
  const host = pg.host.includes(':') ? `[${pg.host}]` : pg.host;
  return `postgresql://${user}:${password}@${host}:${pg.port}/${pg.database}`;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  pg,
  databaseUrl: process.env.DATABASE_URL || buildDatabaseUrl(),
  jwtSecret: process.env.JWT_SECRET || 'medicore-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin:
    process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:4000',
  doctorCapacity: Math.max(1, Number(process.env.DOCTOR_CAPACITY || 1)),
};

export const isProduction = env.nodeEnv === 'production';

/** Descripción legible de la base de datos usada (para logs de inicio). */
export function databaseTarget() {
  return `${env.pg.host}:${env.pg.port}/${env.pg.database} (usuario ${env.pg.user})`;
}
