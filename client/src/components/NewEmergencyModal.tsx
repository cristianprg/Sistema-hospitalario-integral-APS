import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { priorityLabels } from '../lib/format';
import type { Emergency, Episode, Patient, Priority } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Spinner } from './States';

const PRIORITY_DESCRIPTIONS: Record<Priority, string> = {
  alta: 'Atención inmediata',
  media: 'Atención prioritaria',
  baja: 'Puede esperar',
};

interface NewEmergencyModalProps {
  open: boolean;
  patients: Patient[];
  initialPatientId?: number | null;
  initialEpisodeId?: number | null;
  onClose: () => void;
  onCreated: (emergency: Emergency) => void;
}

export function NewEmergencyModal({
  open,
  patients,
  initialPatientId = null,
  initialEpisodeId = null,
  onClose,
  onCreated,
}: NewEmergencyModalProps) {
  const [patientId, setPatientId] = useState('');
  const [episodeId, setEpisodeId] = useState('');
  const [priority, setPriority] = useState<Priority>('media');
  const [reason, setReason] = useState('');
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPatientId(initialPatientId ? String(initialPatientId) : '');
    setEpisodeId(initialEpisodeId ? String(initialEpisodeId) : '');
    setPriority('media');
    setReason('');
    setEpisodes([]);
    setError('');
  }, [open, initialPatientId, initialEpisodeId]);

  useEffect(() => {
    if (!open || !patientId) {
      setEpisodes([]);
      return;
    }

    let active = true;
    setLoadingEpisodes(true);
    api
      .get<Patient>(`/patients/${patientId}`)
      .then((patient) => {
        if (!active) return;
        const available = (patient.episodes || []).filter(
          (episode) =>
            episode.type === 'urgencia' &&
            episode.status === 'abierto' &&
            !episode.emergencyId,
        );
        setEpisodes(available);
        if (
          initialEpisodeId &&
          Number(patientId) === initialPatientId &&
          available.some((episode) => episode.id === initialEpisodeId)
        ) {
          setEpisodeId(String(initialEpisodeId));
        }
      })
      .catch(() => {
        if (active) setEpisodes([]);
      })
      .finally(() => {
        if (active) setLoadingEpisodes(false);
      });

    return () => {
      active = false;
    };
  }, [open, patientId, initialPatientId, initialEpisodeId]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!patientId) {
      setError('Selecciona un paciente.');
      return;
    }
    if (!reason.trim()) {
      setError('Describe el motivo de la emergencia.');
      return;
    }

    setSubmitting(true);
    try {
      const emergency = await api.post<Emergency>('/emergencies', {
        patientId: Number(patientId),
        ...(episodeId ? { episodeId: Number(episodeId) } : {}),
        priority,
        reason: reason.trim(),
      });
      onCreated(emergency);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar la emergencia.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar emergencia"
      subtitle="Clasifica el ingreso para ubicarlo en la cola de urgencias."
      wide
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
            form="new-emergency-form"
            className="btn btn-primary"
            disabled={submitting || !patients.length}
          >
            {submitting ? <Spinner size={17} /> : <Icon name="emergency" size={18} />}
            Registrar emergencia
          </button>
        </>
      }
    >
      <form id="new-emergency-form" className="modal-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        {!patients.length ? (
          <div className="form-alert form-alert-info">
            <Icon name="info" size={18} />
            <span>Primero debes registrar un paciente en el módulo de admisiones.</span>
          </div>
        ) : null}

        <label className="field">
          <span>Paciente *</span>
          <select
            value={patientId}
            onChange={(event) => {
              setPatientId(event.target.value);
              setEpisodeId('');
            }}
            required
          >
            <option value="">Selecciona un paciente</option>
            {patients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.firstName} {patient.lastName} · {patient.medicalRecordNumber}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Episodio asociado</span>
          <select
            value={episodeId}
            onChange={(event) => setEpisodeId(event.target.value)}
            disabled={!patientId || loadingEpisodes}
          >
            <option value="">
              {loadingEpisodes
                ? 'Buscando episodios...'
                : 'Crear un episodio de urgencia automáticamente'}
            </option>
            {episodes.map((episode) => (
              <option key={episode.id} value={episode.id}>
                {episode.episodeNumber} · {episode.reason}
              </option>
            ))}
          </select>
          <small>
            {episodes.length > 0
              ? 'Puedes vincular la emergencia a un episodio de urgencia abierto.'
              : 'Si no existe un episodio abierto, se creará uno de urgencia.'}
          </small>
        </label>

        <div className="field">
          <span>Nivel de prioridad *</span>
          <div className="priority-picker">
            {(['alta', 'media', 'baja'] as Priority[]).map((option) => (
              <label
                key={option}
                className={`priority-card priority-card-${option} ${
                  priority === option ? 'selected' : ''
                }`}
              >
                <input
                  type="radio"
                  name="priority"
                  value={option}
                  checked={priority === option}
                  onChange={() => setPriority(option)}
                />
                <span className="priority-dot" />
                <strong>{priorityLabels[option]}</strong>
                <small>{PRIORITY_DESCRIPTIONS[option]}</small>
              </label>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Motivo de la emergencia *</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej. dolor torácico, dificultad para respirar, traumatismo..."
            rows={3}
            maxLength={500}
            required
          />
        </label>
      </form>
    </Modal>
  );
}
