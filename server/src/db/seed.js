import bcrypt from 'bcryptjs';
import { pool, withTransaction } from './pool.js';

const DEMO_USERS = [
  {
    username: 'admin',
    password: 'admin123',
    fullName: 'Ana Torres',
    role: 'admin',
    specialty: null,
  },
  {
    username: 'admisiones',
    password: 'admisiones123',
    fullName: 'Luis Ramírez',
    role: 'admisiones',
    specialty: null,
  },
  {
    username: 'urgencias',
    password: 'urgencias123',
    fullName: 'Carla Méndez',
    role: 'urgencias',
    specialty: null,
  },
  {
    username: 'medico',
    password: 'medico123',
    fullName: 'Dr. Diego García',
    role: 'medico',
    specialty: 'Medicina de urgencias',
  },
  {
    username: 'dr.vargas',
    password: 'medico123',
    fullName: 'Dra. Sofía Vargas',
    role: 'medico',
    specialty: 'Medicina interna',
  },
  {
    username: 'dr.rojas',
    password: 'medico123',
    fullName: 'Dr. Martín Rojas',
    role: 'medico',
    specialty: 'Cirugía general',
  },
];

async function seedUsers() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  if (rows[0].count > 0) return false;

  for (const user of DEMO_USERS) {
    const hash = await bcrypt.hash(user.password, 10);
    await pool.query(
      `INSERT INTO users (username, password_hash, full_name, role, specialty)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.username, hash, user.fullName, user.role, user.specialty],
    );
  }
  console.log('[seed] Usuarios ficticios creados.');
  return true;
}

async function seedClinicalData() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM patients');
  if (rows[0].count > 0) return false;

  const { rows: userRows } = await pool.query(
    'SELECT id, username FROM users WHERE username IN ($1, $2, $3, $4, $5)',
    ['admin', 'admisiones', 'urgencias', 'medico', 'dr.vargas'],
  );
  const users = Object.fromEntries(userRows.map((u) => [u.username, u.id]));
  if (!users.admisiones) return false;

  await withTransaction(async (client) => {
    const patients = [
      {
        documentType: 'DNI',
        documentNumber: '45123456',
        firstName: 'María Fernanda',
        lastName: 'López',
        birthDate: '1988-04-12',
        sex: 'Femenino',
        phone: '+51 987 654 321',
        email: 'maria.lopez@example.com',
        address: 'Av. Los Olivos 245, Lima',
        bloodType: 'O+',
        allergies: 'Penicilina',
        createdAt: "NOW() - INTERVAL '1 day'",
      },
      {
        documentType: 'DNI',
        documentNumber: '38765432',
        firstName: 'José Antonio',
        lastName: 'Pérez',
        birthDate: '1975-11-03',
        sex: 'Masculino',
        phone: '+51 912 345 678',
        email: 'jose.perez@example.com',
        address: 'Jr. Las Palmeras 118, Callao',
        bloodType: 'A+',
        allergies: null,
        createdAt: "NOW() - INTERVAL '2 days'",
      },
      {
        documentType: 'DNI',
        documentNumber: '52345678',
        firstName: 'Lucía',
        lastName: 'Herrera',
        birthDate: '1996-02-27',
        sex: 'Femenino',
        phone: '+51 998 112 233',
        email: 'lucia.herrera@example.com',
        address: 'Calle San Martín 502, Miraflores',
        bloodType: 'B+',
        allergies: null,
        createdAt: "NOW() - INTERVAL '3 days'",
      },
      {
        documentType: 'CE',
        documentNumber: '00987654',
        firstName: 'Carlos',
        lastName: 'Mendoza',
        birthDate: '1962-09-18',
        sex: 'Masculino',
        phone: '+51 955 443 322',
        email: 'carlos.mendoza@example.com',
        address: 'Av. Arequipa 1840, Lince',
        bloodType: 'AB+',
        allergies: 'Aspirina',
        createdAt: "NOW() - INTERVAL '5 days'",
      },
    ];

    const inserted = [];
    for (const patient of patients) {
      const { rows: created } = await client.query(
        `INSERT INTO patients
          (document_type, document_number, first_name, last_name, birth_date, sex,
           phone, email, address, blood_type, allergies, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, ${patient.createdAt}, ${patient.createdAt})
         RETURNING id, medical_record_number`,
        [
          patient.documentType,
          patient.documentNumber,
          patient.firstName,
          patient.lastName,
          patient.birthDate,
          patient.sex,
          patient.phone,
          patient.email,
          patient.address,
          patient.bloodType,
          patient.allergies,
        ],
      );
      inserted.push(created[0]);
    }

    const byDocument = Object.fromEntries(
      inserted.map((p, index) => [patients[index].documentNumber, p.id]),
    );

    const episodes = [
      {
        patientId: byDocument['45123456'],
        type: 'urgencia',
        reason: 'Dolor torácico opresivo y dificultad para respirar.',
        openedAt: "NOW() - INTERVAL '18 minutes'",
        createdBy: users.urgencias,
      },
      {
        patientId: byDocument['38765432'],
        type: 'urgencia',
        reason: 'Traumatismo en tobillo derecho tras caída.',
        openedAt: "NOW() - INTERVAL '42 minutes'",
        createdBy: users.admisiones,
      },
      {
        patientId: byDocument['52345678'],
        type: 'urgencia',
        reason: 'Cefalea intensa y persistente.',
        openedAt: "NOW() - INTERVAL '65 minutes'",
        createdBy: users.urgencias,
      },
      {
        patientId: byDocument['00987654'],
        type: 'urgencia',
        reason: 'Mareo y presión arterial elevada.',
        openedAt: "NOW() - INTERVAL '3 hours'",
        createdBy: users.urgencias,
        status: 'cerrado',
        closedAt: "NOW() - INTERVAL '2 hours'",
      },
      {
        patientId: byDocument['00987654'],
        type: 'consulta',
        reason: 'Control de hipertensión arterial.',
        openedAt: "NOW() - INTERVAL '2 days'",
        createdBy: users.admisiones,
      },
    ];

    const episodeIds = [];
    for (const episode of episodes) {
      const { rows: created } = await client.query(
        `INSERT INTO episodes
          (patient_id, type, reason, status, opened_at, closed_at, created_by)
         VALUES ($1, $2, $3, $4, ${episode.openedAt},
                 ${episode.closedAt || 'NULL'}, $5)
         RETURNING id`,
        [
          episode.patientId,
          episode.type,
          episode.reason,
          episode.status || 'abierto',
          episode.createdBy,
        ],
      );
      episodeIds.push(created[0].id);
    }

    const emergencies = [
      {
        patientId: byDocument['45123456'],
        episodeId: episodeIds[0],
        priority: 'alta',
        status: 'en_espera',
        reason: 'Dolor torácico opresivo y disnea.',
        arrivedAt: "NOW() - INTERVAL '18 minutes'",
        createdBy: users.urgencias,
      },
      {
        patientId: byDocument['38765432'],
        episodeId: episodeIds[1],
        priority: 'media',
        status: 'en_espera',
        reason: 'Traumatismo en tobillo derecho.',
        arrivedAt: "NOW() - INTERVAL '42 minutes'",
        createdBy: users.admisiones,
      },
      {
        patientId: byDocument['52345678'],
        episodeId: episodeIds[2],
        priority: 'baja',
        status: 'en_atencion',
        reason: 'Cefalea intensa y persistente.',
        arrivedAt: "NOW() - INTERVAL '65 minutes'",
        doctorId: users.medico,
        assignedAt: "NOW() - INTERVAL '25 minutes'",
        createdBy: users.urgencias,
      },
      {
        patientId: byDocument['00987654'],
        episodeId: episodeIds[3],
        priority: 'baja',
        status: 'finalizada',
        reason: 'Mareo y presión arterial elevada.',
        arrivedAt: "NOW() - INTERVAL '3 hours'",
        doctorId: users['dr.vargas'],
        assignedAt: "NOW() - INTERVAL '165 minutes'",
        finishedAt: "NOW() - INTERVAL '2 hours'",
        createdBy: users.urgencias,
      },
    ];

    for (const emergency of emergencies) {
      await client.query(
        `INSERT INTO emergencies
          (patient_id, episode_id, priority, status, reason, arrived_at,
           assigned_doctor_id, assigned_at, finished_at, created_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, ${emergency.arrivedAt}, $6,
                 ${emergency.assignedAt || 'NULL'},
                 ${emergency.finishedAt || 'NULL'}, $7,
                 ${emergency.finishedAt || emergency.assignedAt || emergency.arrivedAt})`,
        [
          emergency.patientId,
          emergency.episodeId,
          emergency.priority,
          emergency.status,
          emergency.reason,
          emergency.doctorId || null,
          emergency.createdBy,
        ],
      );
    }
  });

  console.log('[seed] Pacientes, episodios y emergencias de demostración creados.');
  return true;
}

export async function seedDatabase() {
  const usersSeeded = await seedUsers();
  const clinicalSeeded = await seedClinicalData();
  return { usersSeeded, clinicalSeeded };
}
