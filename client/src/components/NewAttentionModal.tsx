import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { Doctor, Episode, MedicalAttention } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Spinner } from './States';

interface NewAttentionModalProps {
  open: boolean;
  patientId: number;
  patientName: string;
  episodes: Episode[];
  onClose: () => void;
  onCreated: (attention: MedicalAttention) => void;
}

export function NewAttentionModal({
  open,
  patientId,
  patientName,
  episodes,
  onClose,
  onCreated,
}: NewAttentionModalProps) {
  const { user } = useAuth();
  const openEpisodes = useMemo(
    () => episodes.filter((episode) => episode.status === 'abierto'),
    [episodes],
  );

  const [episodeId, setEpisodeId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [observations, setObservations] = useState('');
  const [orders, setOrders] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    const preferred =
      openEpisodes.find((episode) => episode.type === 'hospitalizacion') ||
      openEpisodes[0];
    setEpisodeId(preferred ? String(preferred.id) : '');
    setDoctorId('');
    setDiagnosis('');
    setObservations('');
    setOrders('');
    setError('');

    if (user?.role === 'admin') {
      api
        .get<Doctor[]>('/doctors')
        .then(setDoctors)
        .catch(() => setDoctors([]));
    }
    // Solo se reinicia al abrir el modal; los episodios se leen del render actual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.role]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!episodeId) {
      setError('Selecciona un episodio abierto.');
      return;
    }
    if (user?.role === 'admin' && !doctorId) {
      setError('Selecciona el médico responsable de la atención.');
      return;
    }
    if (!diagnosis.trim()) {
      setError('Registra el diagnóstico simulado.');
      return;
    }

    setSubmitting(true);
    try {
      const attention = await api.post<MedicalAttention>('/attentions', {
        patientId,
        episodeId: Number(episodeId),
        doctorId: user?.role === 'admin' ? Number(doctorId) : undefined,
        diagnosis: diagnosis.trim(),
        observations: observations.trim() || undefined,
        orders: orders.trim() || undefined,
      });
      onCreated(attention);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar la atención.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar atención médica"
      subtitle={patientName}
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
            form="new-attention-form"
            className="btn btn-primary"
            disabled={submitting || !openEpisodes.length}
          >
            {submitting ? <Spinner size={17} /> : <Icon name="clipboard" size={18} />}
            Guardar atención
          </button>
        </>
      }
    >
      <form id="new-attention-form" className="modal-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        {!openEpisodes.length ? (
          <div className="form-alert" role="alert">
            <Icon name="info" size={18} />
            <span>
              El paciente no tiene episodios abiertos. Crea un episodio antes de
              registrar la atención.
            </span>
          </div>
        ) : null}

        <div className="form-grid">
          <label className="field">
            <span>Episodio *</span>
            <select
              value={episodeId}
              onChange={(event) => setEpisodeId(event.target.value)}
              required
            >
              <option value="">Selecciona un episodio</option>
              {openEpisodes.map((episode) => (
                <option key={episode.id} value={episode.id}>
                  {episode.episodeNumber} · {episode.reason.slice(0, 40)}
                </option>
              ))}
            </select>
          </label>

          {user?.role === 'admin' ? (
            <label className="field">
              <span>Médico responsable *</span>
              <select
                value={doctorId}
                onChange={(event) => setDoctorId(event.target.value)}
                required
              >
                <option value="">Selecciona un médico</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.fullName}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="field">
              <span>Médico responsable</span>
              <div className="static-field">
                <Icon name="doctor" size={16} />
                {user?.fullName || 'Médico en sesión'}
              </div>
            </div>
          )}
        </div>

        <label className="field">
          <span>Diagnóstico simulado *</span>
          <textarea
            value={diagnosis}
            onChange={(event) => setDiagnosis(event.target.value)}
            placeholder="Ej. Cuadro compatible con dolor torácico de origen no cardíaco."
            rows={3}
            maxLength={500}
            required
          />
        </label>

        <label className="field">
          <span>Observaciones</span>
          <textarea
            value={observations}
            onChange={(event) => setObservations(event.target.value)}
            placeholder="Evolución, signos vitales u otras notas clínicas."
            rows={3}
            maxLength={2000}
          />
        </label>

        <label className="field">
          <span>Órdenes médicas</span>
          <textarea
            value={orders}
            onChange={(event) => setOrders(event.target.value)}
            placeholder="Ej. Control de signos vitales cada 6 horas."
            rows={2}
            maxLength={2000}
          />
        </label>

        <p className="form-hint">
          <Icon name="info" size={14} />
          Los diagnósticos son ficticios y solo demuestran el flujo académico.
        </p>
      </form>
    </Modal>
  );
}
