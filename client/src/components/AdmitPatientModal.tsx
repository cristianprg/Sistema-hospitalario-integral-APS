import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { BedBoard, Hospitalization, Patient } from '../types';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Spinner } from './States';

interface AdmitPatientModalProps {
  open: boolean;
  onClose: () => void;
  onAdmitted: (hospitalization: Hospitalization) => void;
  patientId?: number;
  patientName?: string;
  bedId?: number;
}

export function AdmitPatientModal({
  open,
  onClose,
  onAdmitted,
  patientId: fixedPatientId,
  patientName,
  bedId,
}: AdmitPatientModalProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [board, setBoard] = useState<BedBoard | null>(null);
  const [patientId, setPatientId] = useState('');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    setPatientId(fixedPatientId ? String(fixedPatientId) : '');
    setSelectedBedId(bedId ? String(bedId) : '');
    setReason('');
    setNotes('');
    setError('');
    setLoading(true);

    Promise.all([
      api.get<Patient[]>('/patients'),
      api.get<BedBoard>('/hospitalization/board'),
    ])
      .then(([patientList, bedBoard]) => {
        setPatients(patientList);
        setBoard(bedBoard);
      })
      .catch((requestError) => {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudo cargar la información de camas.',
        );
      })
      .finally(() => setLoading(false));
  }, [open, fixedPatientId, bedId]);

  const availableBeds = useMemo(
    () =>
      (board?.rooms || []).flatMap((room) =>
        room.beds
          .filter((bed) => bed.status === 'disponible')
          .map((bed) => ({ ...bed, roomLabel: room.name })),
      ),
    [board],
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!patientId) {
      setError('Selecciona el paciente que será hospitalizado.');
      return;
    }
    if (!selectedBedId) {
      setError('Selecciona una cama disponible.');
      return;
    }
    if (!reason.trim()) {
      setError('Describe el motivo de la hospitalización.');
      return;
    }

    setSubmitting(true);
    try {
      const hospitalization = await api.post<Hospitalization>(
        '/hospitalization/admit',
        {
          patientId: Number(patientId),
          bedId: Number(selectedBedId),
          reason: reason.trim(),
          notes: notes.trim() || undefined,
        },
      );
      onAdmitted(hospitalization);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar la hospitalización.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ingresar a hospitalización"
      subtitle="Asigna una cama disponible y abre el episodio de hospitalización."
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
            form="admit-patient-form"
            className="btn btn-primary"
            disabled={submitting || loading || !availableBeds.length}
          >
            {submitting ? <Spinner size={17} /> : <Icon name="bed" size={18} />}
            Hospitalizar
          </button>
        </>
      }
    >
      <form id="admit-patient-form" className="modal-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{error}</span>
          </div>
        ) : null}

        {loading ? (
          <p className="muted-text">
            <Spinner size={16} /> Cargando pacientes y camas disponibles...
          </p>
        ) : null}

        {fixedPatientId ? (
          <div className="field">
            <span>Paciente</span>
            <div className="static-field">
              <Icon name="patients" size={16} />
              {patientName || 'Paciente seleccionado'}
            </div>
          </div>
        ) : (
          <label className="field">
            <span>Paciente *</span>
            <select
              value={patientId}
              onChange={(event) => setPatientId(event.target.value)}
              required
            >
              <option value="">Selecciona un paciente</option>
              {patients.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.firstName} {item.lastName} · {item.medicalRecordNumber}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="field">
          <span>Cama disponible *</span>
          <select
            value={selectedBedId}
            onChange={(event) => setSelectedBedId(event.target.value)}
            required
          >
            <option value="">Selecciona una cama</option>
            {availableBeds.map((bed) => (
              <option key={bed.id} value={bed.id}>
                Habitación {bed.roomLabel} · Cama {bed.code}
              </option>
            ))}
          </select>
          <small>
            {availableBeds.length} camas disponibles de {board?.stats.totalBeds ?? 0}.
          </small>
        </label>

        <label className="field">
          <span>Motivo de hospitalización *</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej. Observación por dolor torácico."
            rows={3}
            maxLength={500}
            required
          />
        </label>

        <label className="field">
          <span>Observaciones</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Indicaciones generales (opcional)."
            rows={2}
            maxLength={1000}
          />
        </label>
      </form>
    </Modal>
  );
}
