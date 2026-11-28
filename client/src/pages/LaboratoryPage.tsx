import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { EmptyState, ErrorState, PageLoader, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { can } from '../lib/permissions';
import type {
  Episode,
  LabPriority,
  LabRequest,
  LabStatus,
  Patient,
} from '../types';

const statusLabels: Record<LabStatus, string> = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  completado: 'Completado',
};

const statusClasses: Record<LabStatus, string> = {
  pendiente: 'status-en_espera',
  en_proceso: 'status-en_atencion',
  completado: 'status-finalizada',
};

type StatusFilter = 'todos' | LabStatus;

export function LaboratoryPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [requests, setRequests] = useState<LabRequest[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('todos');
  const [busyId, setBusyId] = useState<number | null>(null);

  const [newOpen, setNewOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [episodeId, setEpisodeId] = useState('');
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [testName, setTestName] = useState('');
  const [priority, setPriority] = useState<LabPriority>('rutina');
  const [observations, setObservations] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [resultTarget, setResultTarget] = useState<LabRequest | null>(null);
  const [resultText, setResultText] = useState('');
  const [resultObservations, setResultObservations] = useState('');
  const [savingResult, setSavingResult] = useState(false);
  const [resultError, setResultError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [labData, patientData] = await Promise.all([
        api.get<LabRequest[]>('/lab'),
        api.get<Patient[]>('/patients'),
      ]);
      setRequests(labData);
      setPatients(patientData);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo cargar el laboratorio.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!newOpen || !patientId) {
      setEpisodes([]);
      return;
    }
    let active = true;
    api
      .get<Patient>(`/patients/${patientId}`)
      .then((patient) => {
        if (!active) return;
        setEpisodes(
          (patient.episodes || []).filter((episode) => episode.status === 'abierto'),
        );
      })
      .catch(() => {
        if (active) setEpisodes([]);
      });
    return () => {
      active = false;
    };
  }, [newOpen, patientId]);

  const openNew = () => {
    setPatientId('');
    setEpisodeId('');
    setEpisodes([]);
    setTestName('');
    setPriority('rutina');
    setObservations('');
    setFormError('');
    setNewOpen(true);
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (!patientId) {
      setFormError('Selecciona un paciente.');
      return;
    }
    if (!testName.trim()) {
      setFormError('Indica el examen solicitado.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post<LabRequest>('/lab', {
        patientId: Number(patientId),
        ...(episodeId ? { episodeId: Number(episodeId) } : {}),
        testName: testName.trim(),
        priority,
        observations: observations.trim() || undefined,
      });
      setNewOpen(false);
      toast.success('Solicitud de laboratorio registrada.');
      await load(true);
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar la solicitud.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startProcess = async (request: LabRequest) => {
    setBusyId(request.id);
    try {
      await api.patch<LabRequest>(`/lab/${request.id}`, { status: 'en_proceso' });
      toast.success('Solicitud marcada en proceso.');
      await load(true);
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo actualizar la solicitud.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const openResult = (request: LabRequest) => {
    setResultTarget(request);
    setResultText(request.result || '');
    setResultObservations(request.observations || '');
    setResultError('');
  };

  const handleResult = async () => {
    if (!resultTarget) return;
    if (!resultText.trim()) {
      setResultError('Escribe el resultado del examen.');
      return;
    }

    setSavingResult(true);
    setResultError('');
    try {
      await api.patch<LabRequest>(`/lab/${resultTarget.id}`, {
        status: 'completado',
        result: resultText.trim(),
        observations: resultObservations.trim() || undefined,
      });
      setResultTarget(null);
      toast.success('Resultado registrado. Se generó una notificación interna.');
      await load(true);
    } catch (requestError) {
      setResultError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar el resultado.',
      );
    } finally {
      setSavingResult(false);
    }
  };

  const filtered = useMemo(
    () =>
      filter === 'todos'
        ? requests
        : requests.filter((request) => request.status === filter),
    [requests, filter],
  );

  const counts = useMemo(
    () => ({
      pendiente: requests.filter((item) => item.status === 'pendiente').length,
      en_proceso: requests.filter((item) => item.status === 'en_proceso').length,
      completado: requests.filter((item) => item.status === 'completado').length,
    }),
    [requests],
  );

  if (loading) return <PageLoader label="Cargando laboratorio..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="laboratory-page">
      <PageHeader
        eyebrow="Servicios de apoyo"
        title="Laboratorio"
        subtitle="Solicitudes de exámenes y registro de resultados simulados."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void load(true)}
            >
              <Icon name="refresh" size={17} />
              Actualizar
            </button>
            {can.requestLab(user?.role) ? (
              <button type="button" className="btn btn-primary" onClick={openNew}>
                <Icon name="plus" size={18} />
                Nueva solicitud
              </button>
            ) : null}
          </>
        }
      />

      <section className="stats-grid lab-stats">
        <StatCard
          label="Pendientes"
          value={counts.pendiente}
          hint="Esperando toma o procesamiento"
          icon="flask"
          tone="amber"
        />
        <StatCard
          label="En proceso"
          value={counts.en_proceso}
          hint="Muestra en análisis"
          icon="activity"
          tone="blue"
        />
        <StatCard
          label="Completados"
          value={counts.completado}
          hint="Resultados disponibles"
          icon="check"
          tone="teal"
        />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Solicitudes de laboratorio</h2>
            <p>Flujo mínimo: solicitud → proceso → resultado.</p>
          </div>
          <label className="inline-select">
            <span>Estado</span>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as StatusFilter)}
            >
              <option value="todos">Todos</option>
              <option value="pendiente">Pendientes</option>
              <option value="en_proceso">En proceso</option>
              <option value="completado">Completados</option>
            </select>
          </label>
        </div>

        {filtered.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Examen</th>
                  <th>Prioridad</th>
                  <th>Estado</th>
                  <th>Solicitado</th>
                  <th>Resultado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <strong className="cell-strong">
                        {request.firstName} {request.lastName}
                      </strong>
                      <small className="cell-sub">
                        {request.medicalRecordNumber}
                        {request.episodeNumber ? ` · ${request.episodeNumber}` : ''}
                      </small>
                    </td>
                    <td>{request.testName}</td>
                    <td>
                      <span
                        className={`badge ${
                          request.priority === 'urgente'
                            ? 'priority-alta'
                            : 'type-consulta'
                        }`}
                      >
                        {request.priority === 'urgente' ? 'Urgente' : 'Rutina'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${statusClasses[request.status]}`}>
                        {statusLabels[request.status]}
                      </span>
                    </td>
                    <td>{formatDateTime(request.requestedAt)}</td>
                    <td className="reason-cell">
                      {request.result || <span className="muted-text">—</span>}
                    </td>
                    <td className="cell-action">
                      {can.completeLab(user?.role) ? (
                        <div className="row-actions">
                          {request.status === 'pendiente' ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => void startProcess(request)}
                              disabled={busyId === request.id}
                            >
                              {busyId === request.id ? (
                                <Spinner size={14} />
                              ) : (
                                <Icon name="activity" size={14} />
                              )}
                              Iniciar
                            </button>
                          ) : null}
                          {request.status !== 'completado' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => openResult(request)}
                            >
                              <Icon name="check" size={14} />
                              Resultado
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="flask"
            title="Sin solicitudes de laboratorio"
            description="Registra una solicitud para iniciar el flujo de exámenes."
          />
        )}
      </section>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nueva solicitud de laboratorio"
        subtitle="Solicitud simple asociada al paciente y su episodio."
        wide
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setNewOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="lab-request-form"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? <Spinner size={17} /> : <Icon name="flask" size={18} />}
              Registrar solicitud
            </button>
          </>
        }
      >
        <form id="lab-request-form" className="modal-form" onSubmit={handleCreate}>
          {formError ? (
            <div className="form-alert" role="alert">
              <Icon name="alert" size={18} />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="form-grid">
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
                disabled={!patientId}
              >
                <option value="">Sin episodio específico</option>
                {episodes.map((episode) => (
                  <option key={episode.id} value={episode.id}>
                    {episode.episodeNumber} · {episode.reason.slice(0, 40)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Examen solicitado *</span>
              <input
                type="text"
                value={testName}
                onChange={(event) => setTestName(event.target.value)}
                placeholder="Ej. Hemograma completo"
                maxLength={150}
                required
              />
            </label>

            <label className="field">
              <span>Prioridad</span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value as LabPriority)}
              >
                <option value="rutina">Rutina</option>
                <option value="urgente">Urgente</option>
              </select>
            </label>
          </div>

          <label className="field">
            <span>Observaciones</span>
            <textarea
              value={observations}
              onChange={(event) => setObservations(event.target.value)}
              placeholder="Indicaciones para la toma de muestra."
              rows={2}
              maxLength={1000}
            />
          </label>
        </form>
      </Modal>

      <Modal
        open={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        title="Registrar resultado"
        subtitle={
          resultTarget
            ? `${resultTarget.testName} · ${resultTarget.firstName} ${resultTarget.lastName}`
            : undefined
        }
        wide
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setResultTarget(null)}
              disabled={savingResult}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleResult()}
              disabled={savingResult}
            >
              {savingResult ? <Spinner size={17} /> : <Icon name="check" size={18} />}
              Guardar resultado
            </button>
          </>
        }
      >
        {resultError ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{resultError}</span>
          </div>
        ) : null}
        <label className="field">
          <span>Resultado *</span>
          <textarea
            value={resultText}
            onChange={(event) => setResultText(event.target.value)}
            placeholder="Ej. Sin hallazgos significativos."
            rows={4}
            maxLength={2000}
            required
          />
        </label>
        <label className="field">
          <span>Observaciones</span>
          <textarea
            value={resultObservations}
            onChange={(event) => setResultObservations(event.target.value)}
            rows={2}
            maxLength={2000}
          />
        </label>
      </Modal>
    </div>
  );
}
