import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AdmitPatientModal } from '../components/AdmitPatientModal';
import {
  EpisodeStatusBadge,
  EpisodeTypeBadge,
  PriorityBadge,
  StatusBadge,
} from '../components/Badge';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { NewAttentionModal } from '../components/NewAttentionModal';
import { NewEpisodeModal } from '../components/NewEpisodeModal';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, PageLoader, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDate, formatDateTime, formatTime } from '../lib/format';
import { can } from '../lib/permissions';
import type { Episode, MedicalAttention, Patient } from '../types';

export function PatientDetailPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { id } = useParams();
  const patientId = Number(id);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [episodeOpen, setEpisodeOpen] = useState(false);
  const [admitOpen, setAdmitOpen] = useState(false);
  const [attentionOpen, setAttentionOpen] = useState(false);
  const [attentions, setAttentions] = useState<MedicalAttention[]>([]);
  const [attentionsLoading, setAttentionsLoading] = useState(true);
  const [dischargeOpen, setDischargeOpen] = useState(false);
  const [discharging, setDischarging] = useState(false);
  const [dischargeError, setDischargeError] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (!Number.isInteger(patientId) || patientId <= 0) {
        setError('Paciente no válido.');
        setLoading(false);
        return;
      }

      if (!silent) setLoading(true);
      setError('');
      try {
        setPatient(await api.get<Patient>(`/patients/${patientId}`));
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudo cargar el paciente.',
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [patientId],
  );

  const loadAttentions = useCallback(async () => {
    if (!Number.isInteger(patientId) || patientId <= 0) {
      setAttentionsLoading(false);
      return;
    }

    setAttentionsLoading(true);
    try {
      setAttentions(
        await api.get<MedicalAttention[]>(`/attentions?patientId=${patientId}`),
      );
    } catch {
      setAttentions([]);
    } finally {
      setAttentionsLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void load();
    void loadAttentions();
  }, [load, loadAttentions]);

  const handleEpisodeCreated = (episode: Episode) => {
    setEpisodeOpen(false);
    toast.success(
      episode.type === 'urgencia'
        ? 'Episodio de urgencia creado. Ya puedes enviarlo a la cola.'
        : 'Episodio de atención creado.',
    );
    void load(true);
  };

  const handleAdmitted = () => {
    setAdmitOpen(false);
    toast.success('Paciente hospitalizado. La cama quedó ocupada.');
    void load(true);
  };

  const handleAttentionCreated = (attention: MedicalAttention) => {
    setAttentionOpen(false);
    setAttentions((previous) => [attention, ...previous]);
    toast.success('Atención médica registrada.');
    void load(true);
  };

  const handleDischarge = async () => {
    if (!patient?.hospitalizationId) return;

    setDischarging(true);
    setDischargeError('');
    try {
      await api.post(`/hospitalization/${patient.hospitalizationId}/discharge`, {});
      setDischargeOpen(false);
      toast.success('Alta registrada. La cama quedó disponible.');
      void load(true);
    } catch (requestError) {
      setDischargeError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar el alta.',
      );
    } finally {
      setDischarging(false);
    }
  };

  const backLink = (
    <Link to="/pacientes" className="back-link">
      <Icon name="back" size={16} />
      Volver a pacientes
    </Link>
  );

  if (loading) {
    return (
      <div>
        {backLink}
        <PageLoader label="Cargando historia del paciente..." />
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div>
        {backLink}
        <ErrorState
          message={error || 'Paciente no encontrado.'}
          onRetry={() => void load()}
        />
      </div>
    );
  }

  const fullName = `${patient.firstName} ${patient.lastName}`;
  const episodes = patient.episodes || [];
  const openEpisodes = episodes.filter((episode) => episode.status === 'abierto');

  return (
    <div className="patient-detail-page">
      {backLink}

      <PageHeader
        eyebrow={patient.medicalRecordNumber}
        title={fullName}
        subtitle={`${patient.documentType} ${patient.documentNumber} · ${patient.age} años · ${patient.sex}`}
        actions={
          <>
            {can.managePatients(user?.role) ? (
              <Link
                to={`/pacientes/${patient.id}/editar`}
                className="btn btn-secondary"
              >
                <Icon name="edit" size={17} />
                Editar
              </Link>
            ) : null}
            {can.manageHospitalization(user?.role) && !patient.hospitalizationId ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setAdmitOpen(true)}
              >
                <Icon name="bed" size={17} />
                Hospitalizar
              </button>
            ) : null}
            {can.createEpisode(user?.role) ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setEpisodeOpen(true)}
              >
                <Icon name="plus" size={18} />
                Nuevo episodio
              </button>
            ) : null}
          </>
        }
      />

      {patient.allergies ? (
        <div className="allergy-banner">
          <span className="allergy-icon">
            <Icon name="alert" size={19} />
          </span>
          <div>
            <strong>Alergias registradas</strong>
            <span>{patient.allergies}</span>
          </div>
        </div>
      ) : null}

      {patient.hospitalizationId ? (
        <div className="hospitalization-banner">
          <span className="hospitalization-icon">
            <Icon name="bed" size={20} />
          </span>
          <div className="hospitalization-info">
            <strong>
              Hospitalizado · Cama {patient.bedCode}
              {patient.roomName ? ` · Habitación ${patient.roomName}` : ''}
            </strong>
            <span>Ingreso: {formatDateTime(patient.admittedAt)}</span>
          </div>
          <div className="hospitalization-actions">
            <Link to="/hospitalizacion" className="text-link">
              Ver tablero
              <Icon name="arrow-right" size={14} />
            </Link>
            {can.dischargePatient(user?.role) ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDischargeError('');
                  setDischargeOpen(true);
                }}
              >
                <Icon name="logout" size={15} />
                Dar de alta
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="detail-grid">
        <section className="panel info-panel">
          <div className="info-panel-header">
            <span className="info-panel-icon">
              <Icon name="phone" size={18} />
            </span>
            <h2>Contacto</h2>
          </div>
          <div className="info-list">
            <div className="info-row">
              <Icon name="phone" size={16} />
              <div>
                <span>Teléfono</span>
                <strong>{patient.phone || 'No registrado'}</strong>
              </div>
            </div>
            <div className="info-row">
              <Icon name="mail" size={16} />
              <div>
                <span>Correo</span>
                <strong>{patient.email || 'No registrado'}</strong>
              </div>
            </div>
            <div className="info-row">
              <Icon name="location" size={16} />
              <div>
                <span>Dirección</span>
                <strong>{patient.address || 'No registrada'}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="panel info-panel">
          <div className="info-panel-header">
            <span className="info-panel-icon">
              <Icon name="activity" size={18} />
            </span>
            <h2>Datos clínicos</h2>
          </div>
          <div className="info-list">
            <div className="info-row">
              <Icon name="calendar" size={16} />
              <div>
                <span>Fecha de nacimiento</span>
                <strong>
                  {formatDate(patient.birthDate)} · {patient.age} años
                </strong>
              </div>
            </div>
            <div className="info-row">
              <Icon name="user" size={16} />
              <div>
                <span>Sexo</span>
                <strong>{patient.sex}</strong>
              </div>
            </div>
            <div className="info-row">
              <Icon name="shield" size={16} />
              <div>
                <span>Grupo sanguíneo</span>
                <strong>{patient.bloodType || 'No registrado'}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="panel info-panel">
          <div className="info-panel-header">
            <span className="info-panel-icon">
              <Icon name="clipboard" size={18} />
            </span>
            <h2>Registro</h2>
          </div>
          <div className="info-list">
            <div className="info-row">
              <Icon name="clipboard" size={16} />
              <div>
                <span>Historia clínica</span>
                <strong>{patient.medicalRecordNumber}</strong>
              </div>
            </div>
            <div className="info-row">
              <Icon name="calendar" size={16} />
              <div>
                <span>Registrado</span>
                <strong>{formatDateTime(patient.createdAt)}</strong>
              </div>
            </div>
            <div className="info-row">
              <Icon name="clock" size={16} />
              <div>
                <span>Última actualización</span>
                <strong>{formatDateTime(patient.updatedAt)}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="panel episodes-panel">
        <div className="panel-header">
          <div>
            <h2>Historial de episodios</h2>
            <p>{episodes.length} episodios de atención registrados.</p>
          </div>
          {can.createEpisode(user?.role) ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEpisodeOpen(true)}
            >
              <Icon name="plus" size={16} />
              Nuevo episodio
            </button>
          ) : null}
        </div>

        {episodes.length ? (
          <div className="table-wrap">
            <table className="data-table episodes-table">
              <thead>
                <tr>
                  <th>Episodio</th>
                  <th>Tipo</th>
                  <th>Motivo</th>
                  <th>Estado</th>
                  <th>Emergencia</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {episodes.map((episode) => (
                  <tr key={episode.id}>
                    <td>
                      <strong className="cell-strong">
                        {episode.episodeNumber}
                      </strong>
                      <small className="cell-sub">
                        {formatDateTime(episode.openedAt)}
                      </small>
                    </td>
                    <td>
                      <EpisodeTypeBadge type={episode.type} />
                    </td>
                    <td className="reason-cell">{episode.reason}</td>
                    <td>
                      <EpisodeStatusBadge status={episode.status} />
                    </td>
                    <td>
                      {episode.emergencyId &&
                      episode.emergencyPriority &&
                      episode.emergencyStatus ? (
                        <div className="badge-stack">
                          <PriorityBadge priority={episode.emergencyPriority} />
                          <StatusBadge status={episode.emergencyStatus} />
                        </div>
                      ) : (
                        <span className="muted-text">—</span>
                      )}
                    </td>
                    <td className="cell-action">
                      {episode.status === 'abierto' &&
                      episode.type === 'urgencia' &&
                      !episode.emergencyId &&
                      can.createEmergency(user?.role) ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            navigate(
                              `/urgencias?patientId=${patient.id}&episodeId=${episode.id}&nuevo=1`,
                            )
                          }
                        >
                          <Icon name="emergency" size={15} />
                          Enviar a urgencias
                        </button>
                      ) : episode.emergencyId ? (
                        <Link to="/urgencias" className="text-link">
                          Ver en urgencias
                          <Icon name="arrow-right" size={14} />
                        </Link>
                      ) : (
                        <span className="muted-text">
                          {episode.status === 'cerrado'
                            ? `Cerrado ${formatTime(episode.closedAt)}`
                            : 'Sin emergencia'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="clipboard"
            title="Sin episodios de atención"
            description={
              can.createEpisode(user?.role)
                ? 'Crea el primer episodio para iniciar el historial del paciente.'
                : 'Este paciente aún no tiene episodios registrados.'
            }
            action={
              can.createEpisode(user?.role) ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setEpisodeOpen(true)}
                >
                  <Icon name="plus" size={17} />
                  Nuevo episodio
                </button>
              ) : null
            }
          />
        )}
      </section>

      <section className="panel attentions-panel">
        <div className="panel-header">
          <div>
            <h2>Atenciones médicas</h2>
            <p>{attentions.length} atenciones registradas.</p>
          </div>
          {can.recordAttention(user?.role) ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setAttentionOpen(true)}
              disabled={!openEpisodes.length}
              title={
                openEpisodes.length
                  ? undefined
                  : 'El paciente no tiene episodios abiertos.'
              }
            >
              <Icon name="clipboard" size={16} />
              Registrar atención
            </button>
          ) : null}
        </div>

        {attentionsLoading ? (
          <p className="muted-text">
            <Spinner size={16} /> Cargando atenciones médicas...
          </p>
        ) : attentions.length ? (
          <div className="attention-list">
            {attentions.map((attention) => (
              <article key={attention.id} className="attention-card">
                <header className="attention-header">
                  <div>
                    <strong>{attention.doctorName}</strong>
                    <span>
                      {attention.doctorSpecialty || 'Medicina general'} ·{' '}
                      {attention.episodeNumber}
                    </span>
                  </div>
                  <span className="attention-date">
                    <Icon name="calendar" size={14} />
                    {formatDateTime(attention.createdAt)}
                  </span>
                </header>
                <div className="attention-block">
                  <span>Diagnóstico</span>
                  <p>{attention.diagnosis}</p>
                </div>
                {attention.observations ? (
                  <div className="attention-block">
                    <span>Observaciones</span>
                    <p>{attention.observations}</p>
                  </div>
                ) : null}
                {attention.orders ? (
                  <div className="attention-block">
                    <span>Órdenes médicas</span>
                    <p>{attention.orders}</p>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            compact
            icon="clipboard"
            title="Sin atenciones médicas"
            description={
              can.recordAttention(user?.role)
                ? 'Registra la primera atención del paciente.'
                : 'Este paciente aún no tiene atenciones registradas.'
            }
          />
        )}
      </section>

      <p className="detail-footnote">
        <Icon name="info" size={15} />
        Los episodios de urgencia abiertos pueden enviarse a la cola de emergencias.
      </p>

      <NewEpisodeModal
        open={episodeOpen}
        patientId={patient.id}
        patientName={fullName}
        onClose={() => setEpisodeOpen(false)}
        onCreated={handleEpisodeCreated}
      />

      <AdmitPatientModal
        open={admitOpen}
        patientId={patient.id}
        patientName={fullName}
        onClose={() => setAdmitOpen(false)}
        onAdmitted={handleAdmitted}
      />

      <NewAttentionModal
        open={attentionOpen}
        patientId={patient.id}
        patientName={fullName}
        episodes={episodes}
        onClose={() => setAttentionOpen(false)}
        onCreated={handleAttentionCreated}
      />

      <Modal
        open={dischargeOpen}
        onClose={() => setDischargeOpen(false)}
        title="Registrar alta hospitalaria"
        subtitle={`${fullName} · cama ${patient.bedCode ?? ''}`}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDischargeOpen(false)}
              disabled={discharging}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleDischarge()}
              disabled={discharging}
            >
              {discharging ? <Spinner size={17} /> : <Icon name="check" size={18} />}
              Confirmar alta
            </button>
          </>
        }
      >
        {dischargeError ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{dischargeError}</span>
          </div>
        ) : null}
        <p className="muted-text">
          Al confirmar el alta, la cama quedará disponible y el episodio de
          hospitalización se cerrará automáticamente.
        </p>
      </Modal>
    </div>
  );
}
