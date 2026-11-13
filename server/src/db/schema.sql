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

-- Refuerza a nivel de base de datos la exclusividad del recurso "médico".
-- Cada médico puede atender una emergencia a la vez (capacidad configurable
-- a futuro; este índice asume capacidad = 1).
CREATE UNIQUE INDEX IF NOT EXISTS one_active_case_per_doctor
  ON emergencies (assigned_doctor_id)
  WHERE status = 'en_atencion';
