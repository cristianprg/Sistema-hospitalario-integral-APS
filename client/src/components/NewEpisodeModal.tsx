import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { Episode, EpisodeType } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Spinner } from './States';

interface NewEpisodeModalProps {
  open: boolean;
  patientId: number;
  patientName: string;
  onClose: () => void;
  onCreated: (episode: Episode) => void;
}

export function NewEpisodeModal({
  open,
  patientId,
  patientName,
  onClose,
  onCreated,
}: NewEpisodeModalProps) {
  const [type, setType] = useState<EpisodeType>('consulta');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setType('consulta');
    setReason('');
    setError('');
  }, [open]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!reason.trim()) {
      setError('Describe el motivo de atención.');
      return;
    }

    setSubmitting(true);
    try {
      const episode = await api.post<Episode>(`/patients/${patientId}/episodes`, {
        type,
        reason: reason.trim(),
      });
      onCreated(episode);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo crear el episodio.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nuevo episodio de atención"
      subtitle={patientName}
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
            form="new-episode-form"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? <Spinner size={17} /> : <Icon name="plus" size={18} />}
            Crear episodio
          </button>
        </>
      }
    >
      <form id="new-episode-form" className="modal-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        <label className="field">
          <span>Tipo de episodio *</span>
          <select
            value={type}
            onChange={(event) => setType(event.target.value as EpisodeType)}
          >
            <option value="consulta">Consulta externa</option>
            <option value="urgencia">Urgencia</option>
            <option value="hospitalizacion">Hospitalización</option>
          </select>
          <small>
            Los episodios de urgencia pueden enviarse al módulo de emergencias.
          </small>
        </label>

        <label className="field">
          <span>Motivo de atención *</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe brevemente el motivo de la atención."
            rows={4}
            maxLength={500}
            required
          />
        </label>
      </form>
    </Modal>
  );
}
