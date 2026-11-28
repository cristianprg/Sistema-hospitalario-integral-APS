import { Router } from 'express';
import { query } from '../../db/pool.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { recordAudit } from '../../utils/audit.js';
import { asyncHandler, HttpError } from '../../utils/errors.js';
import {
  optionalEmail,
  optionalText,
  requireDate,
  requireEnum,
  requireId,
  requireText,
} from '../../utils/validation.js';
import {
  getEpisodeById,
  getPatientById,
  listPatients,
  patientAge,
} from './patients.service.js';

const router = Router();
const DOCUMENT_TYPES = ['DNI', 'CE', 'Pasaporte'];
const SEXES = ['Femenino', 'Masculino', 'Otro'];
const EPISODE_TYPES = ['consulta', 'urgencia', 'hospitalizacion'];

function validatePatientPayload(body, existing = {}) {
  return {
    documentType: requireEnum(
      body.documentType ?? existing.documentType,
      DOCUMENT_TYPES,
      'tipo de documento',
    ),
    documentNumber: requireText(
      body.documentNumber ?? existing.documentNumber,
      'número de documento',
      { max: 30 },
    ),
    firstName: requireText(body.firstName ?? existing.firstName, 'nombres', {
      max: 100,
    }),
    lastName: requireText(body.lastName ?? existing.lastName, 'apellidos', {
      max: 100,
    }),
    birthDate: requireDate(body.birthDate ?? existing.birthDate, 'fecha de nacimiento'),
    sex: requireEnum(body.sex ?? existing.sex, SEXES, 'sexo'),
    phone: optionalText(body.phone ?? existing.phone, 'teléfono', { max: 30 }),
    email: optionalEmail(body.email ?? existing.email, 'correo'),
    address: optionalText(body.address ?? existing.address, 'dirección', { max: 300 }),
    bloodType: optionalText(body.bloodType ?? existing.bloodType, 'grupo sanguíneo', {
      max: 10,
    }),
    allergies: optionalText(body.allergies ?? existing.allergies, 'alergias', {
      max: 500,
    }),
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const patients = await listPatients({ search });
    res.json(patients);
  }),
);

router.post(
  '/',
  requireAuth,
  requireRole('admin', 'admisiones'),
  asyncHandler(async (req, res) => {
    const data = validatePatientPayload(req.body);
    const { rows } = await query(
      `INSERT INTO patients
        (document_type, document_number, first_name, last_name, birth_date, sex,
         phone, email, address, blood_type, allergies)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, medical_record_number AS "medicalRecordNumber", created_at AS "createdAt"`,
      [
        data.documentType,
        data.documentNumber,
        data.firstName,
        data.lastName,
        data.birthDate,
        data.sex,
        data.phone,
        data.email,
        data.address,
        data.bloodType,
        data.allergies,
      ],
    );

    const patient = await getPatientById(rows[0].id);
    await recordAudit({
      user: req.user,
      action: 'Registró paciente',
      module: 'pacientes',
      resource: 'patient',
      resourceId: patient.id,
      detail: `${patient.firstName} ${patient.lastName} · ${patient.medicalRecordNumber}`,
    });
    res.status(201).json(patient);
  }),
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const patient = await getPatientById(id);
    if (!patient) throw new HttpError(404, 'Paciente no encontrado.');
    res.json(patient);
  }),
);

router.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'admisiones'),
  asyncHandler(async (req, res) => {
    const id = requireId(req.params.id);
    const existing = await getPatientById(id);
    if (!existing) throw new HttpError(404, 'Paciente no encontrado.');

    const data = validatePatientPayload(req.body, existing);
    await query(
      `UPDATE patients SET
         document_type = $1,
         document_number = $2,
         first_name = $3,
         last_name = $4,
         birth_date = $5,
         sex = $6,
         phone = $7,
         email = $8,
         address = $9,
         blood_type = $10,
         allergies = $11,
         updated_at = NOW()
       WHERE id = $12`,
      [
        data.documentType,
        data.documentNumber,
        data.firstName,
        data.lastName,
        data.birthDate,
        data.sex,
        data.phone,
        data.email,
        data.address,
        data.bloodType,
        data.allergies,
        id,
      ],
    );

    const patient = await getPatientById(id);
    await recordAudit({
      user: req.user,
      action: 'Actualizó paciente',
      module: 'pacientes',
      resource: 'patient',
      resourceId: patient.id,
      detail: `${patient.firstName} ${patient.lastName}`,
    });
    res.json(patient);
  }),
);

router.post(
  '/:id/episodes',
  requireAuth,
  requireRole('admin', 'admisiones', 'urgencias'),
  asyncHandler(async (req, res) => {
    const patientId = requireId(req.params.id);
    const type = requireEnum(req.body.type, EPISODE_TYPES, 'tipo de episodio');
    const reason = requireText(req.body.reason, 'motivo de atención', { max: 500 });

    const { rows: patientRows } = await query(
      'SELECT id, birth_date AS "birthDate" FROM patients WHERE id = $1',
      [patientId],
    );
    if (!patientRows[0]) throw new HttpError(404, 'Paciente no encontrado.');

    const { rows } = await query(
      `INSERT INTO episodes (patient_id, type, reason, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [patientId, type, reason, req.user.id],
    );

    const episode = await getEpisodeById(rows[0].id);
    await recordAudit({
      user: req.user,
      action: 'Creó episodio de atención',
      module: 'pacientes',
      resource: 'episode',
      resourceId: episode.id,
      detail: `${episode.episodeNumber} · ${type}`,
    });
    res.status(201).json({
      ...episode,
      patientAge: patientAge(patientRows[0].birthDate),
    });
  }),
);

export default router;
