import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { Doctor, Emergency } from '../types';
import { Avatar } from './Avatar';
import { AvailabilityBadge } from './Badge';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Spinner } from './States';

interface AssignDoctorModalProps {
  open: boolean;
  emergency: Emergency | null;
  doctors: Doctor[];
  onClose: () => void;
  onAssigned: (emergency: Emergency) => void;
}

export function AssignDoctorModal({
  open,
  emergency,
  doctors,
  onClose,
  onAssigned,
}: AssignDoctorModalProps) {
  const { user } = useAuth();
  const [doctorId, setDoctorId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const availableDoctors = doctors.filter((doctor) => doctor.available);
    const currentDoctor =
      user?.role === 'medico'
        ? availableDoctors.find((doctor) => doctor.id === user.id)
        : undefined;
    setDoctorId(String((currentDoctor || availableDoctors[0])?.id || ''));
    setError('');
  }, [open, doctors, user]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!emergency || !doctorId) {
      setError('Selecciona un médico disponible.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const updated = await api.patch<Emergency>(
        `/emergencies/${emergency.id}/assign`,
        { doctorId: Number(doctorId) },
      );
      onAssigned(updated);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo asignar el médico.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const availableCount = doctors.filter((doctor) => doctor.available).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Asignar médico"
      subtitle={
        emergency
          ? `${emergency.firstName} ${emergency.lastName} · ${emergency.medicalRecordNumber}`
          : undefined
      }
      footer={
        <>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="assign-doctor-form"
            className="btn btn-primary"
            disabled={submitting || !availableCount}
          >
            {submitting ? <Spinner size={17} /> : <Icon name="doctor" size={18} />}
            Asignar y atender
          </button>
        </>
      }
    >
      <form id="assign-doctor-form" className="modal-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        {emergency ? (
          <div className="assignment-summary">
            <div>
              <span>Motivo</span>
              <strong>{emergency.reason}</strong>
            </div>
            <div>
              <span>Tiempo en espera</span>
              <strong>{emergency.waitMinutes} min</strong>
            </div>
          </div>
        ) : null}

        {!availableCount ? (
          <div className="form-alert">
            <Icon name="alert" size={18} />
            <span>
              Todos los médicos están ocupados. Finaliza una atención para liberar un
              recurso.
            </span>
          </div>
        ) : null}

        <div className="field">
          <span>Médicos del servicio</span>
          <div className="doctor-picker">
            {doctors.map((doctor) => (
              <label
                key={doctor.id}
                className={`doctor-option ${
                  doctorId === String(doctor.id) ? 'selected' : ''
                } ${!doctor.available ? 'disabled' : ''}`}
              >
                <input
                  type="radio"
                  name="doctor"
                  value={doctor.id}
                  checked={doctorId === String(doctor.id)}
                  disabled={!doctor.available}
                  onChange={() => setDoctorId(String(doctor.id))}
                />
                <Avatar name={doctor.fullName} size="sm" />
                <span className="doctor-option-info">
                  <strong>{doctor.fullName}</strong>
                  <small>{doctor.specialty || 'Medicina general'}</small>
                </span>
                <AvailabilityBadge available={doctor.available} />
              </label>
            ))}
          </div>
        </div>

        <p className="modal-hint">
          <Icon name="info" size={15} />
          Cada médico puede atender una emergencia activa. La asignación inicia la
          atención y ocupa el recurso.
        </p>
      </form>
    </Modal>
  );
}
