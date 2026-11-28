import { episodeTypeLabels, priorityLabels, roleLabels } from '../lib/format';
import type {
  EmergencyStatus,
  EpisodeStatus,
  EpisodeType,
  Priority,
  Role,
} from '../types';

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`badge priority-badge priority-${priority}`}>
      <span className="badge-dot" />
      {priorityLabels[priority]}
    </span>
  );
}

const statusLabels: Record<EmergencyStatus, string> = {
  en_espera: 'En espera',
  en_atencion: 'En atención',
  finalizada: 'Finalizada',
};

export function StatusBadge({ status }: { status: EmergencyStatus }) {
  return (
    <span className={`badge status-badge status-${status}`}>
      <span className="badge-dot" />
      {statusLabels[status]}
    </span>
  );
}

export function EpisodeTypeBadge({ type }: { type: EpisodeType }) {
  return <span className={`badge type-badge type-${type}`}>{episodeTypeLabels[type]}</span>;
}

export function EpisodeStatusBadge({ status }: { status: EpisodeStatus }) {
  return (
    <span className={`badge episode-status episode-status-${status}`}>
      {status === 'abierto' ? 'Abierto' : 'Cerrado'}
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return <span className={`badge role-badge role-${role}`}>{roleLabels[role]}</span>;
}

export function AvailabilityBadge({ available }: { available: boolean }) {
  return (
    <span
      className={`badge availability-badge ${
        available ? 'availability-available' : 'availability-busy'
      }`}
    >
      <span className="badge-dot" />
      {available ? 'Disponible' : 'Ocupado'}
    </span>
  );
}
