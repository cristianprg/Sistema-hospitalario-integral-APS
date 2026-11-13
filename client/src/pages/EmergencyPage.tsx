import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AssignDoctorModal } from '../components/AssignDoctorModal';
import { Avatar } from '../components/Avatar';
import {
  PriorityBadge,
  StatusBadge,
} from '../components/Badge';
import { Icon } from '../components/Icon';
import { NewEmergencyModal } from '../components/NewEmergencyModal';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import {
  EmptyState,
  ErrorState,
  PageLoader,
  Spinner,
} from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import {
  formatMinutes,
  formatTime,
  priorityLabels,
} from '../lib/format';
import { can } from '../lib/permissions';
import type {
  Doctor,
  Emergency,
  Patient,
  Priority,
} from '../types';

type LoadMode = 'initial' | 'manual' | 'silent';
type PriorityFilter = 'todas' | Priority;

function parsePositiveInteger(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

interface EmergencyCardProps {
  emergency: Emergency;
  canTriage: boolean;
  canAssign: boolean;
  canChangeStatus: boolean;
  busy: boolean;
  onAssign: (emergency: Emergency) => void;
  onFinalize: (emergency: Emergency) => void;
  onChangePriority: (emergency: Emergency, priority: Priority) => void;
}

function EmergencyCard({
  emergency,
  canTriage,
  canAssign,
  canChangeStatus,
  busy,
  onAssign,
  onFinalize,
  onChangePriority,
}: EmergencyCardProps) {
  const patientName = `${emergency.firstName} ${emergency.lastName}`;

  return (
    <article
      className={`emergency-card emergency-${emergency.priority} emergency-${emergency.status}`}
    >
      <div className="card-topline">
        <div className="card-badges">
          {canTriage && emergency.status !== 'finalizada' ? (
            <select
              className={`priority-select priority-select-${emergency.priority}`}
              value={emergency.priority}
              onChange={(event) =>
                onChangePriority(emergency, event.target.value as Priority)
              }
              disabled={busy}
              aria-label={`Cambiar prioridad de ${patientName}`}
              title="Reclasificar prioridad"
            >
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          ) : (
            <PriorityBadge priority={emergency.priority} />
          )}
          <StatusBadge status={emergency.status} />
        </div>
        <span
          className="wait-chip"
          title="Tiempo desde el ingreso a urgencias"
        >
          <Icon name="clock" size={13} />
          {formatMinutes(emergency.waitMinutes)}
        </span>
      </div>

      <div className="card-patient">
        <Avatar name={patientName} size="sm" />
        <div>
          <strong>{patientName}</strong>
          <span>
            {emergency.medicalRecordNumber} · {emergency.patientAge} años ·{' '}
            {emergency.sex}
          </span>
        </div>
      </div>

      <p className="card-reason">{emergency.reason}</p>

      <div className="card-meta">
        <span>
          <Icon name="calendar" size={14} />
          Ingreso {formatTime(emergency.arrivedAt)}
        </span>
        <span>
          <Icon name="clipboard" size={14} />
          {emergency.episodeNumber}
        </span>
      </div>

      {emergency.doctorName ? (
        <div className="card-doctor">
          <span className="card-doctor-icon">
            <Icon name="doctor" size={16} />
          </span>
          <div>
            <span>Médico asignado</span>
            <strong>{emergency.doctorName}</strong>
            <small>{emergency.doctorSpecialty || 'Medicina general'}</small>
          </div>
        </div>
      ) : null}

      {emergency.status === 'en_espera' ? (
        canAssign ? (
          <button
            type="button"
            className="btn btn-primary btn-sm btn-block"
            onClick={() => onAssign(emergency)}
            disabled={busy}
          >
            <Icon name="doctor" size={16} />
            Asignar médico
          </button>
        ) : (
          <p className="card-pending">
            <Icon name="clock" size={15} />
            Pendiente de asignación
          </p>
        )
      ) : emergency.status === 'en_atencion' ? (
        canChangeStatus ? (
          <button
            type="button"
            className="btn btn-finish btn-sm btn-block"
            onClick={() => onFinalize(emergency)}
            disabled={busy}
          >
            {busy ? <Spinner size={16} /> : <Icon name="check" size={16} />}
            Finalizar atención
          </button>
        ) : (
          <p className="card-pending">
            <Icon name="activity" size={15} />
            Atención en curso
          </p>
        )
      ) : (
        <p className="card-finished">
          <Icon name="check" size={15} />
          Finalizada {formatTime(emergency.finishedAt)}
        </p>
      )}
    </article>
  );
}

export function EmergencyPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [emergencies, setEmergencies] = useState<Emergency[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('todas');
  const [newOpen, setNewOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<Emergency | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const canTriage = can.triage(user?.role);
  const canAssign = can.assignDoctor(user?.role);
  const canChangeStatus = can.changeEmergencyStatus(user?.role);

  const load = useCallback(async (mode: LoadMode = 'initial') => {
    if (mode === 'initial') setLoading(true);
    if (mode === 'manual') setRefreshing(true);
    if (mode !== 'silent') setError('');

    try {
      const [emergencyData, doctorData, patientData] = await Promise.all([
        api.get<Emergency[]>('/emergencies'),
        api.get<Doctor[]>('/doctors'),
        api.get<Patient[]>('/patients'),
      ]);
      setEmergencies(emergencyData);
      setDoctors(doctorData);
      setPatients(patientData);
      setLastUpdated(new Date());
    } catch (requestError) {
      if (mode !== 'silent') {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'No se pudo cargar el módulo de urgencias.',
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load('initial');
    const timer = window.setInterval(() => void load('silent'), 25000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void load('silent');
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [load]);

  const wantsNew = searchParams.get('nuevo') === '1';
  const initialPatientId = parsePositiveInteger(searchParams.get('patientId'));
  const initialEpisodeId = parsePositiveInteger(searchParams.get('episodeId'));

  useEffect(() => {
    if (!loading && wantsNew && can.createEmergency(user?.role)) {
      setNewOpen(true);
    }
  }, [loading, wantsNew, user?.role]);

  const closeNewModal = () => {
    setNewOpen(false);
    if (wantsNew) setSearchParams({}, { replace: true });
  };

  const handleCreated = (emergency: Emergency) => {
    setNewOpen(false);
    setSearchParams({}, { replace: true });
    toast.success(
      `Emergencia registrada con prioridad ${priorityLabels[
        emergency.priority
      ].toLowerCase()}.`,
    );
    void load('silent');
  };

  const handleAssigned = (emergency: Emergency) => {
    setAssignTarget(null);
    toast.success(`Emergencia asignada a ${emergency.doctorName}.`);
    void load('silent');
  };

  const handleFinalize = async (emergency: Emergency) => {
    const confirmed = window.confirm(
      `¿Finalizar la atención de ${emergency.firstName} ${emergency.lastName}? El episodio asociado se cerrará.`,
    );
    if (!confirmed) return;

    setBusyId(emergency.id);
    try {
      await api.patch<Emergency>(`/emergencies/${emergency.id}/status`, {
        status: 'finalizada',
      });
      toast.success('Atención finalizada. El médico quedó disponible nuevamente.');
      await load('silent');
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo finalizar la atención.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePriorityChange = async (
    emergency: Emergency,
    priority: Priority,
  ) => {
    if (priority === emergency.priority) return;
    setBusyId(emergency.id);
    try {
      const updated = await api.patch<Emergency>(
        `/emergencies/${emergency.id}/priority`,
        { priority },
      );
      setEmergencies((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(`Prioridad actualizada a ${priorityLabels[priority].toLowerCase()}.`);
      void load('silent');
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo actualizar la prioridad.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(
    () =>
      priorityFilter === 'todas'
        ? emergencies
        : emergencies.filter(
            (emergency) => emergency.priority === priorityFilter,
          ),
    [emergencies, priorityFilter],
  );

  const waiting = filtered.filter(
    (emergency) => emergency.status === 'en_espera',
  );
  const inAttention = filtered.filter(
    (emergency) => emergency.status === 'en_atencion',
  );
  const finished = filtered
    .filter((emergency) => emergency.status === 'finalizada')
    .sort(
      (a, b) =>
        new Date(b.finishedAt || 0).getTime() -
        new Date(a.finishedAt || 0).getTime(),
    );

  const waitingCount = emergencies.filter(
    (emergency) => emergency.status === 'en_espera',
  ).length;
  const attentionCount = emergencies.filter(
    (emergency) => emergency.status === 'en_atencion',
  ).length;
  const highPriorityCount = emergencies.filter(
    (emergency) => emergency.status === 'en_espera' && emergency.priority === 'alta',
  ).length;
  const availableDoctors = doctors.filter((doctor) => doctor.available).length;

  return (
    <div className="emergency-page">
      <PageHeader
        eyebrow="Urgencias"
        title="Dashboard de emergencias"
        subtitle="Clasifica ingresos, visualiza la cola priorizada y administra los recursos disponibles."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void load('manual')}
              disabled={refreshing}
            >
              {refreshing ? (
                <Spinner size={17} />
              ) : (
                <Icon name="refresh" size={17} />
              )}
              Actualizar
            </button>
            {can.createEmergency(user?.role) ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setNewOpen(true)}
              >
                <Icon name="plus" size={18} />
                Nueva emergencia
              </button>
            ) : null}
          </>
        }
      />

      {loading ? (
        <PageLoader label="Cargando cola de urgencias..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load('initial')} />
      ) : (
        <>
          <section className="stats-grid emergency-stats">
            <StatCard
              label="En espera"
              value={waitingCount}
              hint="Pendientes de asignación"
              icon="clock"
              tone="amber"
            />
            <StatCard
              label="En atención"
              value={attentionCount}
              hint="Recursos actualmente ocupados"
              icon="activity"
              tone="blue"
            />
            <StatCard
              label="Prioridad alta"
              value={highPriorityCount}
              hint="Casos de atención inmediata"
              icon="alert"
              tone="red"
            />
            <StatCard
              label="Médicos disponibles"
              value={`${availableDoctors}/${doctors.length}`}
              hint="Capacidad para nuevas urgencias"
              icon="doctor"
              tone="teal"
            />
          </section>

          {waiting.length > 0 && availableDoctors === 0 ? (
            <div className="inline-alert">
              <Icon name="alert" size={19} />
              <div>
                <strong>No hay médicos disponibles</strong>
                <span>
                  La cola seguirá priorizada hasta que se libere un recurso al
                  finalizar una atención.
                </span>
              </div>
            </div>
          ) : null}

          <div className="board-toolbar">
            <div className="board-filter">
              <label className="inline-select">
                <span>Filtrar prioridad</span>
                <select
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(event.target.value as PriorityFilter)
                  }
                >
                  <option value="todas">Todas</option>
                  <option value="alta">Alta</option>
                  <option value="media">Media</option>
                  <option value="baja">Baja</option>
                </select>
              </label>
              <span className="priority-rule">
                Orden de cola: <strong>Alta → Media → Baja</strong> · luego por hora
                de ingreso
              </span>
            </div>
            <span className="sync-note">
              <span className="live-dot" />
              Actualizado {lastUpdated ? formatTime(lastUpdated.toISOString()) : '—'}
            </span>
          </div>

          <div className="emergency-board">
            <section className="board-column column-waiting">
              <div className="column-header">
                <div>
                  <span className="column-dot" />
                  <h2>En espera</h2>
                </div>
                <span className="column-count">{waiting.length}</span>
              </div>
              <p className="column-subtitle">Prioridad descendente y llegada</p>
              <div className="board-list">
                {waiting.length ? (
                  waiting.map((emergency) => (
                    <EmergencyCard
                      key={emergency.id}
                      emergency={emergency}
                      canTriage={canTriage}
                      canAssign={canAssign}
                      canChangeStatus={canChangeStatus}
                      busy={busyId === emergency.id}
                      onAssign={setAssignTarget}
                      onFinalize={(item) => void handleFinalize(item)}
                      onChangePriority={(item, priority) =>
                        void handlePriorityChange(item, priority)
                      }
                    />
                  ))
                ) : (
                  <EmptyState
                    compact
                    icon="check"
                    title="Sin emergencias en espera"
                    description="No hay casos pendientes con este filtro."
                  />
                )}
              </div>
            </section>

            <section className="board-column column-attention">
              <div className="column-header">
                <div>
                  <span className="column-dot" />
                  <h2>En atención</h2>
                </div>
                <span className="column-count">{inAttention.length}</span>
              </div>
              <p className="column-subtitle">Casos con médico asignado</p>
              <div className="board-list">
                {inAttention.length ? (
                  inAttention.map((emergency) => (
                    <EmergencyCard
                      key={emergency.id}
                      emergency={emergency}
                      canTriage={canTriage}
                      canAssign={canAssign}
                      canChangeStatus={canChangeStatus}
                      busy={busyId === emergency.id}
                      onAssign={setAssignTarget}
                      onFinalize={(item) => void handleFinalize(item)}
                      onChangePriority={(item, priority) =>
                        void handlePriorityChange(item, priority)
                      }
                    />
                  ))
                ) : (
                  <EmptyState
                    compact
                    icon="activity"
                    title="Sin atenciones activas"
                    description="Asigna un médico a un caso en espera."
                  />
                )}
              </div>
            </section>

            <section className="board-column column-finished">
              <div className="column-header">
                <div>
                  <span className="column-dot" />
                  <h2>Finalizadas</h2>
                </div>
                <span className="column-count">{finished.length}</span>
              </div>
              <p className="column-subtitle">Últimas atenciones cerradas</p>
              <div className="board-list">
                {finished.length ? (
                  finished.map((emergency) => (
                    <EmergencyCard
                      key={emergency.id}
                      emergency={emergency}
                      canTriage={canTriage}
                      canAssign={canAssign}
                      canChangeStatus={canChangeStatus}
                      busy={busyId === emergency.id}
                      onAssign={setAssignTarget}
                      onFinalize={(item) => void handleFinalize(item)}
                      onChangePriority={(item, priority) =>
                        void handlePriorityChange(item, priority)
                      }
                    />
                  ))
                ) : (
                  <EmptyState
                    compact
                    icon="clipboard"
                    title="Sin atenciones finalizadas"
                    description="Las atenciones cerradas aparecerán aquí."
                  />
                )}
              </div>
            </section>
          </div>

          <p className="board-footnote">
            <Icon name="info" size={15} />
            La cola se actualiza automáticamente cada 25 segundos. Cada médico puede
            atender una emergencia a la vez; al finalizar, el recurso vuelve a estar
            disponible.
          </p>
        </>
      )}

      <NewEmergencyModal
        open={newOpen}
        patients={patients}
        initialPatientId={initialPatientId}
        initialEpisodeId={initialEpisodeId}
        onClose={closeNewModal}
        onCreated={handleCreated}
      />

      <AssignDoctorModal
        open={Boolean(assignTarget)}
        emergency={assignTarget}
        doctors={doctors}
        onClose={() => setAssignTarget(null)}
        onAssigned={handleAssigned}
      />
    </div>
  );
}
