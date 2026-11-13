import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../../..');

// Variables de entorno: .env de la raíz y, opcionalmente, server/.env.
dotenv.config({ path: path.join(rootDir, '.env'), quiet: true });
dotenv.config({ path: path.join(rootDir, 'server', '.env'), quiet: true });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://medicore:medicore@localhost:5432/medicore',
  jwtSecret: process.env.JWT_SECRET || 'medicore-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin:
    process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:4000',
  doctorCapacity: Math.max(1, Number(process.env.DOCTOR_CAPACITY || 1)),
};

export const isProduction = env.nodeEnv === 'production';
