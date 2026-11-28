-- MediCore · Esquema base (Sprints 1-3)
-- Se ejecuta de forma idempotente al iniciar el servidor.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'admisiones', 'medico', 'urgencias')),
  specialty TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS patient_mrn_seq START WITH 1;
CREATE SEQUENCE IF NOT EXISTS episode_number_seq START WITH 1;

CREATE TABLE IF NOT EXISTS patients (
  id SERIAL PRIMARY KEY,
  medical_record_number TEXT NOT NULL UNIQUE
    DEFAULT ('MC-' || LPAD(nextval('patient_mrn_seq')::TEXT, 6, '0')),
  document_type TEXT NOT NULL DEFAULT 'DNI'
    CHECK (document_type IN ('DNI', 'CE', 'Pasaporte')),
  document_number TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  birth_date DATE NOT NULL,
  sex TEXT NOT NULL CHECK (sex IN ('Femenino', 'Masculino', 'Otro')),
  phone TEXT,
  email TEXT,
  address TEXT,
  blood_type TEXT,
  allergies TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS episodes (
  id SERIAL PRIMARY KEY,
  episode_number TEXT NOT NULL UNIQUE
    DEFAULT ('EP-' || LPAD(nextval('episode_number_seq')::TEXT, 6, '0')),
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('consulta', 'urgencia', 'hospitalizacion')),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'abierto' CHECK (status IN ('abierto', 'cerrado')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS emergencies (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  episode_id INTEGER NOT NULL UNIQUE REFERENCES episodes(id) ON DELETE CASCADE,
  priority TEXT NOT NULL CHECK (priority IN ('alta', 'media', 'baja')),
  status TEXT NOT NULL DEFAULT 'en_espera'
    CHECK (status IN ('en_espera', 'en_atencion', 'finalizada')),
  reason TEXT NOT NULL,
  arrived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_doctor_id INTEGER REFERENCES users(id),
  assigned_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  notes TEXT,
  created_by INTEGER REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_episodes_patient ON episodes (patient_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_emergencies_queue
  ON emergencies (status, priority, arrived_at);

-- ---------------------------------------------------------------------------
-- Sprint 4 · Hospitalización: habitaciones, camas y atenciones médicas
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  floor TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS beds (
  id SERIAL PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'disponible'
    CHECK (status IN ('disponible', 'ocupada')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hospitalizations (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  episode_id INTEGER NOT NULL UNIQUE REFERENCES episodes(id) ON DELETE CASCADE,
  bed_id INTEGER NOT NULL REFERENCES beds(id),
  status TEXT NOT NULL DEFAULT 'activa'
    CHECK (status IN ('activa', 'alta')),
  reason TEXT NOT NULL,
  notes TEXT,
  admitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  discharged_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES users(id),
  discharged_by INTEGER REFERENCES users(id)
);

-- Un paciente y una cama solo pueden tener una hospitalización activa.
CREATE UNIQUE INDEX IF NOT EXISTS one_active_hospitalization_per_bed
  ON hospitalizations (bed_id) WHERE status = 'activa';
CREATE UNIQUE INDEX IF NOT EXISTS one_active_hospitalization_per_patient
  ON hospitalizations (patient_id) WHERE status = 'activa';
CREATE INDEX IF NOT EXISTS idx_hospitalizations_status
  ON hospitalizations (status, admitted_at DESC);

CREATE TABLE IF NOT EXISTS medical_attentions (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  episode_id INTEGER NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  doctor_id INTEGER NOT NULL REFERENCES users(id),
  diagnosis TEXT NOT NULL,
  observations TEXT,
  orders TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attentions_patient
  ON medical_attentions (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attentions_episode
  ON medical_attentions (episode_id, created_at DESC);

-- Refuerza a nivel de base de datos la exclusividad del recurso "médico".
-- Cada médico puede atender una emergencia a la vez (capacidad configurable
-- a futuro; este índice asume capacidad = 1).
CREATE UNIQUE INDEX IF NOT EXISTS one_active_case_per_doctor
  ON emergencies (assigned_doctor_id)
  WHERE status = 'en_atencion';

-- ---------------------------------------------------------------------------
-- Sprint 5 · Servicios de apoyo: laboratorio, farmacia, notificaciones y
-- auditoría básica. Versiones mínimas e integradas al flujo hospitalario.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lab_requests (
  id SERIAL PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  episode_id INTEGER REFERENCES episodes(id) ON DELETE SET NULL,
  requested_by INTEGER REFERENCES users(id),
  completed_by INTEGER REFERENCES users(id),
  test_name TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'rutina'
    CHECK (priority IN ('rutina', 'urgente')),
  status TEXT NOT NULL DEFAULT 'pendiente'
    CHECK (status IN ('pendiente', 'en_proceso', 'completado')),
  result TEXT,
  observations TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_lab_requests_status
  ON lab_requests (status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_requests_patient
  ON lab_requests (patient_id, requested_at DESC);

CREATE TABLE IF NOT EXISTS medications (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  presentation TEXT,
  unit TEXT NOT NULL DEFAULT 'unidad',
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_stock INTEGER NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medication_movements (
  id SERIAL PRIMARY KEY,
  medication_id INTEGER NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  patient_id INTEGER REFERENCES patients(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('entrada', 'salida')),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_medication_movements_created
  ON medication_movements (created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info'
    CHECK (type IN ('info', 'alerta', 'exito')),
  module TEXT,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON notifications (is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username TEXT,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  resource TEXT,
  resource_id INTEGER,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created
  ON audit_log (created_at DESC);
