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

async function seedHospitalization() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM rooms');
  if (rows[0].count > 0) return false;

  await withTransaction(async (client) => {
    const rooms = [
      { name: '101', floor: '1' },
      { name: '102', floor: '1' },
      { name: '201', floor: '2' },
      { name: '202', floor: '2' },
    ];
    const bedIds = {};

    for (const room of rooms) {
      const { rows: createdRoom } = await client.query(
        'INSERT INTO rooms (name, floor) VALUES ($1, $2) RETURNING id',
        [room.name, room.floor],
      );
      for (const suffix of ['A', 'B']) {
        const code = `${room.name}-${suffix}`;
        const { rows: createdBed } = await client.query(
          'INSERT INTO beds (room_id, code) VALUES ($1, $2) RETURNING id',
          [createdRoom[0].id, code],
        );
        bedIds[code] = createdBed[0].id;
      }
    }

    // Una hospitalización activa de ejemplo para poder demostrar el traslado
    // y el alta sin tener que registrar datos manualmente.
    let { rows: patientRows } = await client.query(
      `SELECT id FROM patients WHERE document_number = '00987654' LIMIT 1`,
    );
    if (!patientRows[0]) {
      const fallback = await client.query('SELECT id FROM patients ORDER BY id LIMIT 1');
      patientRows = fallback.rows;
    }
    const { rows: doctorRows } = await client.query(
      "SELECT id FROM users WHERE username = 'dr.vargas' LIMIT 1",
    );

    const patient = patientRows[0];
    const doctor = doctorRows[0];
    if (!patient || !doctor) return;

    const { rows: episodeRows } = await client.query(
      `INSERT INTO episodes (patient_id, type, reason, opened_at, created_by)
       VALUES ($1, 'hospitalizacion', $2, NOW() - INTERVAL '6 hours', $3)
       RETURNING id`,
      [patient.id, 'Hospitalización para observación clínica.', doctor.id],
    );

    const { rows: hospitalizationRows } = await client.query(
      `INSERT INTO hospitalizations
        (patient_id, episode_id, bed_id, reason, admitted_at, created_by)
       VALUES ($1, $2, $3, $4, NOW() - INTERVAL '6 hours', $5)
       RETURNING id`,
      [
        patient.id,
        episodeRows[0].id,
        bedIds['201-A'],
        'Observación por dolor torácico y control de presión arterial.',
        doctor.id,
      ],
    );

    await client.query("UPDATE beds SET status = 'ocupada' WHERE id = $1", [
      bedIds['201-A'],
    ]);

    await client.query(
      `INSERT INTO medical_attentions
        (patient_id, episode_id, doctor_id, diagnosis, observations, orders, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW() - INTERVAL '4 hours')`,
      [
        patient.id,
        episodeRows[0].id,
        doctor.id,
        'Dolor torácico en observación (diagnóstico simulado).',
        'Paciente estable, sin signos de alarma.',
        'Control de signos vitales cada 6 horas. Reposo relativo.',
      ],
    );

    console.log(
      `[seed] Habitaciones y camas creadas. Hospitalización activa #${hospitalizationRows[0].id}.`,
    );
  });

  return true;
}

async function seedOperationalData() {
  const { rows: medicationCount } = await pool.query(
    'SELECT COUNT(*)::int AS count FROM medications',
  );

  let seeded = false;

  if (medicationCount[0].count === 0) {
    const medications = [
      ['Paracetamol', 'Tableta 500 mg', 'tableta', 120, 20],
      ['Omeprazol', 'Cápsula 20 mg', 'cápsula', 8, 10],
      ['Ibuprofeno', 'Tableta 400 mg', 'tableta', 60, 15],
      ['Solución fisiológica', 'Frasco 500 ml', 'frasco', 4, 6],
      ['Amoxicilina', 'Cápsula 500 mg', 'cápsula', 45, 10],
      ['Suero glucosado', 'Frasco 500 ml', 'frasco', 18, 8],
    ];

    for (const medication of medications) {
      await pool.query(
        `INSERT INTO medications (name, presentation, unit, stock, min_stock)
         VALUES ($1, $2, $3, $4, $5)`,
        medication,
      );
    }
    seeded = true;
  }

  const { rows: labCount } = await pool.query(
    'SELECT COUNT(*)::int AS count FROM lab_requests',
  );
  if (labCount[0].count === 0) {
    const { rows: patients } = await pool.query(
      'SELECT id FROM patients ORDER BY id LIMIT 3',
    );
    const { rows: doctors } = await pool.query(
      "SELECT id FROM users WHERE username = 'dr.vargas' LIMIT 1",
    );
    const doctorId = doctors[0]?.id ?? null;

    const requests = [
      {
        testName: 'Hemograma completo',
        priority: 'urgente',
        status: 'pendiente',
        result: null,
        observations: 'Control de dolor torácico.',
        hoursAgo: '2 hours',
      },
      {
        testName: 'Glucosa en ayunas',
        priority: 'rutina',
        status: 'en_proceso',
        result: null,
        observations: 'Muestra tomada, pendiente de procesamiento.',
        hoursAgo: '4 hours',
      },
      {
        testName: 'Radiografía de tobillo',
        priority: 'rutina',
        status: 'completado',
        result: 'Sin fractura evidente. Esguince leve.',
        observations: 'Paciente estable.',
        hoursAgo: '6 hours',
      },
    ];

    for (let index = 0; index < requests.length && patients.length; index += 1) {
      const patient = patients[index % patients.length];
      const request = requests[index];
      await pool.query(
        `INSERT INTO lab_requests
          (patient_id, episode_id, requested_by, test_name, priority, status,
           result, observations, requested_at, completed_at, completed_by)
         VALUES (
           $1::int,
           (SELECT id FROM episodes WHERE patient_id = $1::int ORDER BY opened_at DESC LIMIT 1),
           $2::int, $3::text, $4::text, $5::text, $6::text, $7::text,
           NOW() - $8::interval,
           CASE WHEN $5::text = 'completado' THEN NOW() - INTERVAL '1 hour' ELSE NULL END,
           CASE WHEN $5::text = 'completado' THEN $2::int ELSE NULL END
         )`,
        [
          patient.id,
          doctorId,
          request.testName,
          request.priority,
          request.status,
          request.result,
          request.observations,
          request.hoursAgo,
        ],
      );
    }
    seeded = true;
  }

  const { rows: notificationCount } = await pool.query(
    'SELECT COUNT(*)::int AS count FROM notifications',
  );
  if (notificationCount[0].count === 0) {
    await pool.query(
      `INSERT INTO notifications (title, message, type, module, link)
       VALUES
         ('Resultados de laboratorio pendientes',
          'Hay solicitudes de laboratorio pendientes de revisión.',
          'info', 'laboratorio', '/laboratorio'),
         ('Inventario bajo',
          'Omeprazol y solución fisiológica están por debajo del stock mínimo.',
          'alerta', 'farmacia', '/farmacia')`,
    );
    seeded = true;
  }

  return seeded;
}

export async function seedDatabase() {
  const usersSeeded = await seedUsers();
  const clinicalSeeded = await seedClinicalData();
  const hospitalizationSeeded = await seedHospitalization();
  const operationalSeeded = await seedOperationalData();
  return {
    usersSeeded,
    clinicalSeeded,
    hospitalizationSeeded,
    operationalSeeded,
  };
}
