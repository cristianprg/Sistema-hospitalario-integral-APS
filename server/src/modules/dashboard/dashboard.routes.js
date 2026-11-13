import { Router } from 'express';
import { query } from '../../db/pool.js';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';
import { listDoctors } from '../doctors/doctors.service.js';
import { listEmergencies } from '../emergencies/emergencies.service.js';
import { listPatients } from '../patients/patients.service.js';

const router = Router();

router.get(
  '/summary',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const [patientsResult, episodesResult, emergencyStats, doctors, waiting, recentPatients] =
      await Promise.all([
        query('SELECT COUNT(*)::int AS count FROM patients'),
        query("SELECT COUNT(*)::int AS count FROM episodes WHERE status = 'abierto'"),
        query(
          `SELECT
             COUNT(*) FILTER (WHERE status = 'en_espera')::int AS waiting,
             COUNT(*) FILTER (WHERE status = 'en_atencion')::int AS "inAttention",
             COUNT(*) FILTER (WHERE status = 'finalizada' AND finished_at >= CURRENT_DATE)::int AS "finishedToday",
             COUNT(*) FILTER (WHERE status = 'en_espera' AND priority = 'alta')::int AS "highPriorityWaiting"
           FROM emergencies`,
        ),
        listDoctors(),
        listEmergencies({ status: 'en_espera' }),
        listPatients({ limit: 5 }),
      ]);

    const stats = emergencyStats.rows[0];
    res.json({
      stats: {
        patients: patientsResult.rows[0].count,
        openEpisodes: episodesResult.rows[0].count,
        waiting: stats.waiting,
        inAttention: stats.inAttention,
        finishedToday: stats.finishedToday,
        highPriorityWaiting: stats.highPriorityWaiting,
        totalDoctors: doctors.length,
        availableDoctors: doctors.filter((doctor) => doctor.available).length,
      },
      priorityQueue: waiting.slice(0, 5),
      doctors,
      recentPatients,
    });
  }),
);

export default router;
