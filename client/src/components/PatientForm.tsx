import { useState, type FormEvent } from 'react';
import type {
  DocumentType,
  Patient,
  PatientPayload,
  Sex,
} from '../types';
import { Icon } from './Icon';
import { Spinner } from './States';

const EMPTY_FORM: PatientPayload = {
  documentType: 'DNI',
  documentNumber: '',
  firstName: '',
  lastName: '',
  birthDate: '',
  sex: 'Femenino',
  phone: '',
  email: '',
  address: '',
  bloodType: '',
  allergies: '',
};

const BLOOD_TYPES = ['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Desconocido'];

interface PatientFormProps {
  mode: 'create' | 'edit';
  initial?: Patient;
  submitting: boolean;
  error?: string;
  onSubmit: (payload: PatientPayload) => void;
  onCancel: () => void;
}

export function PatientForm({
  mode,
  initial,
  submitting,
  error,
  onSubmit,
  onCancel,
}: PatientFormProps) {
  const [form, setForm] = useState<PatientPayload>(() =>
    initial
      ? {
          documentType: initial.documentType,
          documentNumber: initial.documentNumber,
          firstName: initial.firstName,
          lastName: initial.lastName,
          birthDate: initial.birthDate,
          sex: initial.sex,
          phone: initial.phone || '',
          email: initial.email || '',
          address: initial.address || '',
          bloodType: initial.bloodType || '',
          allergies: initial.allergies || '',
        }
      : EMPTY_FORM,
  );
  const [localError, setLocalError] = useState('');

  const setField = <K extends keyof PatientPayload>(
    field: K,
    value: PatientPayload[K],
  ) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setLocalError('');

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setLocalError('Los nombres y apellidos son obligatorios.');
      return;
    }
    if (!form.documentNumber.trim()) {
      setLocalError('El número de documento es obligatorio.');
      return;
    }
    if (!form.birthDate) {
      setLocalError('La fecha de nacimiento es obligatoria.');
      return;
    }
    if (new Date(`${form.birthDate}T00:00:00`) > new Date()) {
      setLocalError('La fecha de nacimiento no puede ser futura.');
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setLocalError('Ingresa un correo electrónico válido.');
      return;
    }

    onSubmit({
      ...form,
      documentNumber: form.documentNumber.trim(),
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      allergies: form.allergies.trim(),
    });
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form className="panel form-panel" onSubmit={handleSubmit}>
      {(localError || error) && (
        <div className="form-alert" role="alert">
          <Icon name="alert" size={18} />
          <span>{localError || error}</span>
        </div>
      )}

      <section className="form-section">
        <div className="section-title">
          <div>
            <h2>Datos personales</h2>
            <p>Información de identificación del paciente.</p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Tipo de documento *</span>
            <select
              value={form.documentType}
              onChange={(event) =>
                setField('documentType', event.target.value as DocumentType)
              }
            >
              <option value="DNI">DNI</option>
              <option value="CE">Carné de extranjería</option>
              <option value="Pasaporte">Pasaporte</option>
            </select>
          </label>

          <label className="field">
            <span>Número de documento *</span>
            <input
              type="text"
              value={form.documentNumber}
              onChange={(event) => setField('documentNumber', event.target.value)}
              placeholder="Ej. 45123456"
              maxLength={30}
              required
            />
          </label>

          <label className="field">
            <span>Nombres *</span>
            <input
              type="text"
              value={form.firstName}
              onChange={(event) => setField('firstName', event.target.value)}
              placeholder="Ej. María Fernanda"
              maxLength={100}
              required
            />
          </label>

          <label className="field">
            <span>Apellidos *</span>
            <input
              type="text"
              value={form.lastName}
              onChange={(event) => setField('lastName', event.target.value)}
              placeholder="Ej. López Ramos"
              maxLength={100}
              required
            />
          </label>

          <label className="field">
            <span>Fecha de nacimiento *</span>
            <input
              type="date"
              value={form.birthDate}
              max={today}
              onChange={(event) => setField('birthDate', event.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Sexo *</span>
            <select
              value={form.sex}
              onChange={(event) => setField('sex', event.target.value as Sex)}
            >
              <option value="Femenino">Femenino</option>
              <option value="Masculino">Masculino</option>
              <option value="Otro">Otro</option>
            </select>
          </label>
        </div>
      </section>

      <section className="form-section">
        <div className="section-title">
          <div>
            <h2>Contacto y datos clínicos</h2>
            <p>Datos complementarios para la atención del paciente.</p>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Teléfono</span>
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => setField('phone', event.target.value)}
              placeholder="Ej. +51 987 654 321"
              maxLength={30}
            />
          </label>

          <label className="field">
            <span>Correo electrónico</span>
            <input
              type="email"
              value={form.email}
              onChange={(event) => setField('email', event.target.value)}
              placeholder="paciente@example.com"
              maxLength={160}
            />
          </label>

          <label className="field field-full">
            <span>Dirección</span>
            <input
              type="text"
              value={form.address}
              onChange={(event) => setField('address', event.target.value)}
              placeholder="Calle, número, distrito"
              maxLength={300}
            />
          </label>

          <label className="field">
            <span>Grupo sanguíneo</span>
            <select
              value={form.bloodType}
              onChange={(event) => setField('bloodType', event.target.value)}
            >
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type || 'No registrado'}
                </option>
              ))}
            </select>
          </label>

          <label className="field field-full">
            <span>Alergias conocidas</span>
            <textarea
              value={form.allergies}
              onChange={(event) => setField('allergies', event.target.value)}
              placeholder="Ej. penicilina, aspirina. Dejar vacío si no presenta."
              rows={3}
              maxLength={500}
            />
          </label>
        </div>
      </section>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? <Spinner size={17} /> : <Icon name="check" size={18} />}
          {mode === 'create' ? 'Registrar paciente' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
}
