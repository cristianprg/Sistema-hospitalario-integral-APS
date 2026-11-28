import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { env, isProduction } from './config/env.js';
import { query } from './db/pool.js';
import { asyncHandler } from './utils/errors.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './modules/auth/auth.routes.js';
import patientRoutes from './modules/patients/patients.routes.js';
import emergencyRoutes from './modules/emergencies/emergencies.routes.js';
import doctorRoutes from './modules/doctors/doctors.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import hospitalizationRoutes from './modules/hospitalization/hospitalization.routes.js';
import attentionRoutes from './modules/attentions/attentions.routes.js';
import labRoutes from './modules/lab/lab.routes.js';
import pharmacyRoutes from './modules/pharmacy/pharmacy.routes.js';
import notificationRoutes from './modules/notifications/notifications.routes.js';
import auditRoutes from './modules/audit/audit.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const allowedOrigins = env.corsOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * El frontend local se sirve de dos formas:
 *  - desarrollo: http://localhost:5173, con el proxy de Vite hacia la API;
 *  - producción: el propio Express sirve la SPA, de modo que el origen de la
 *    petición coincide con el del servidor.
 * Por eso siempre se acepta el propio origen, además de los orígenes
 * declarados en CORS_ORIGIN.
 */
function isAllowedOrigin(origin, req) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;

  const host = req.headers.host;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

app.disable('x-powered-by');
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    // Un origen no permitido no recibe cabeceras CORS: el navegador bloquea
    // la respuesta en el cliente, sin provocar errores 500 en el servidor.
    callback(null, {
      origin: origin && isAllowedOrigin(origin, req) ? origin : false,
      credentials: false,
    });
  }),
);
app.use(express.json({ limit: '1mb' }));

app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    await query('SELECT 1');
    res.json({
      status: 'ok',
      service: 'MediCore API',
      environment: env.nodeEnv,
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  }),
);

app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/emergencies', emergencyRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/hospitalization', hospitalizationRoutes);
app.use('/api/attentions', attentionRoutes);
app.use('/api/lab', labRoutes);
app.use('/api/pharmacy', pharmacyRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api', notFoundHandler);

// En producción, el backend también sirve el frontend compilado.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
