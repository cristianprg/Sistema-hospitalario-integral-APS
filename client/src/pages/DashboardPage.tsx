import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { AvailabilityBadge, PriorityBadge } from '../components/Badge';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { EmptyState, ErrorState, PageLoader } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  formatDate,
  formatLongDate,
  formatMinutes,
  formatTime,
  roleLabels,
} from '../lib/format';
import { can } from '../lib/permissions';
import type { DashboardSummary } from '../types';

export function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSummary(await api.get<DashboardSummary>('/dashboard/summary'));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo cargar el dashboard.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoader label="Cargando dashboard..." />;
  if (error || !summary) {
    return (
      <ErrorState
        message={error || 'No hay información disponible.'}
        onRetry={() => void load()}
      />
    );
  }

  const firstName = (user?.fullName || '')
    .replace(/^(Dr\.|Dra\.)\s+/i, '')
    .split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const { stats } = summary;

  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow={formatLongDate()}
        title={`${greeting}, ${firstName}`}
        subtitle={`Vista general de la operación · ${roleLabels[user?.role || 'admin']}`}
        actions={
          <>
            {can.managePatients(user?.role) ? (
              <Link to="/pacientes/nuevo" className="btn btn-secondary">
                <Icon name="plus" size={18} />
                Registrar paciente
              </Link>
            ) : null}
            {can.createEmergency(user?.role) ? (
              <Link to="/urgencias?nuevo=1" className="btn btn-primary">
                <Icon name="emergency" size={18} />
                Nueva emergencia
              </Link>
            ) : null}
          </>
        }
      />

      {stats.highPriorityWaiting > 0 ? (
        <Link to="/urgencias" className="priority-alert">
          <span className="priority-alert-icon">
            <Icon name="alert" size={20} />
          </span>
          <div>
            <strong>
              {stats.highPriorityWaiting}{' '}
              {stats.highPriorityWaiting === 1
                ? 'emergencia de alta prioridad en espera'
                : 'emergencias de alta prioridad en espera'}
            </strong>
            <span>Revisa la cola de urgencias para asignar atención.</span>
          </div>
          <Icon name="arrow-right" size={19} />
        </Link>
      ) : null}

      <section className="stats-grid">
        <StatCard
          label="Pacientes registrados"
          value={stats.patients}
          hint="Admisiones en el sistema"
          icon="patients"
          tone="teal"
        />
        <StatCard
          label="Episodios abiertos"
          value={stats.openEpisodes}
          hint="Atenciones en curso o pendientes"
          icon="clipboard"
          tone="violet"
        />
        <StatCard
          label="En espera"
          value={stats.waiting}
          hint={`${stats.highPriorityWaiting} con prioridad alta`}
          icon="clock"
          tone="amber"
        />
        <StatCard
          label="En atención"
          value={stats.inAttention}
          hint={`${stats.finishedToday} finalizadas hoy`}
          icon="activity"
          tone="blue"
        />
        <StatCard
          label="Médicos disponibles"
          value={`${stats.availableDoctors}/${stats.totalDoctors}`}
          hint="Recursos para asignación"
          icon="doctor"
          tone="teal"
        />
        <StatCard
          label="Camas disponibles"
          value={`${stats.availableBeds}/${stats.totalBeds}`}
          hint={`${stats.hospitalized} pacientes hospitalizados`}
          icon="bed"
          tone="blue"
        />
        <StatCard
          label="Resultados pendientes"
          value={stats.pendingResults}
          hint={`${stats.completedResultsToday} completados hoy`}
          icon="flask"
          tone="violet"
        />
        <StatCard
          label="Medicamentos por reponer"
          value={stats.lowStockMedications}
          hint="Inventario en o bajo el mínimo"
          icon="pill"
          tone="red"
        />
      </section>

      <div className="dashboard-grid">
        <section className="panel queue-panel">
          <div className="panel-header">
            <div>
              <h2>Cola de prioridad</h2>
              <p>Emergencias en espera, ordenadas por gravedad e ingreso.</p>
            </div>
            <Link to="/urgencias" className="text-link">
              Ver urgencias
              <Icon name="arrow-right" size={15} />
            </Link>
          </div>

          {summary.priorityQueue.length ? (
            <div className="queue-list">
              {summary.priorityQueue.map((emergency) => (
                <Link
                  key={emergency.id}
                  to="/urgencias"
                  className="queue-item"
                >
                  <span
                    className={`priority-bar priority-bar-${emergency.priority}`}
                  />
                  <div className="queue-info">
                    <strong>
                      {emergency.firstName} {emergency.lastName}
                    </strong>
                    <span>
                      {emergency.medicalRecordNumber} · {emergency.reason}
                    </span>
                  </div>
                  <div className="queue-meta">
                    <PriorityBadge priority={emergency.priority} />
                    <span className="queue-wait">
                      <Icon name="clock" size={14} />
                      {formatMinutes(emergency.waitMinutes)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon="check"
              title="Sin emergencias en espera"
              description="La cola de urgencias está al día."
            />
          )}
        </section>

        <section className="panel doctors-panel">
          <div className="panel-header">
            <div>
              <h2>Equipo médico</h2>
              <p>Disponibilidad para atender emergencias.</p>
            </div>
            <span className="panel-count">{stats.availableDoctors} libres</span>
          </div>

          <div className="doctor-list">
            {summary.doctors.map((doctor) => (
              <div key={doctor.id} className="doctor-row">
                <Avatar name={doctor.fullName} size="sm" />
                <div className="doctor-row-info">
                  <strong>{doctor.fullName}</strong>
                  <span>{doctor.specialty || 'Medicina general'}</span>
                </div>
                <AvailabilityBadge available={doctor.available} />
              </div>
            ))}
            {!summary.doctors.length ? (
              <EmptyState
                compact
                icon="doctor"
                title="Sin médicos registrados"
                description="Agrega médicos para asignar emergencias."
              />
            ) : null}
          </div>
        </section>
      </div>

      <section className="panel recent-patients-panel">
        <div className="panel-header">
          <div>
            <h2>Pacientes recientes</h2>
            <p>Últimos registros creados por admisiones.</p>
          </div>
          <Link to="/pacientes" className="text-link">
            Ver todos
            <Icon name="arrow-right" size={15} />
          </Link>
        </div>

        {summary.recentPatients.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Documento</th>
                  <th>Edad / Sexo</th>
                  <th>Episodios abiertos</th>
                  <th>Registro</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentPatients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <Link
                        to={`/pacientes/${patient.id}`}
                        className="person-cell"
                      >
                        <Avatar
                          name={`${patient.firstName} ${patient.lastName}`}
                          size="sm"
                        />
                        <span>
                          <strong>
                            {patient.firstName} {patient.lastName}
                          </strong>
                          <small>{patient.medicalRecordNumber}</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <span className="cell-strong">{patient.documentNumber}</span>
                      <small className="cell-sub">{patient.documentType}</small>
                    </td>
                    <td>
                      {patient.age} años · {patient.sex}
                    </td>
                    <td>
                      <span className="count-pill">{patient.openEpisodes}</span>
                    </td>
                    <td>{formatDate(patient.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="patients"
            title="Aún no hay pacientes"
            description="Registra el primer paciente para comenzar el flujo de admisiones."
          />
        )}
      </section>

      <p className="dashboard-footnote">
        <Icon name="info" size={15} />
        Datos ficticios · Última consulta del panel: {formatTime(new Date().toISOString())}
      </p>
    </div>
  );
}
