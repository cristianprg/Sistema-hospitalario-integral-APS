import type { EpisodeType, Priority, Role } from '../types';

const dateFormatter = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  // Las fechas sin hora (AAAA-MM-DD) se interpretan en horario local para
  // evitar que se muestren un día antes.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  return dateFormatter.format(date);
}

export function formatLongDate(date = new Date()) {
  const text = longDateFormatter.format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTime(value: string | null | undefined) {
  if (!value) return '—';
  return timeFormatter.format(new Date(value));
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return '—';
  return dateTimeFormatter.format(new Date(value));
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export function initials(name: string) {
  return name
    .replace(/^(Dr\.|Dra\.)\s+/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export const roleLabels: Record<Role, string> = {
  admin: 'Administrador',
  admisiones: 'Admisiones',
  medico: 'Médico',
  urgencias: 'Urgencias',
};

export const priorityLabels: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};

export const episodeTypeLabels: Record<EpisodeType, string> = {
  consulta: 'Consulta',
  urgencia: 'Urgencia',
  hospitalizacion: 'Hospitalización',
};

export function patientAge(birthDate: string) {
  const birth = new Date(`${birthDate}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age;
}
