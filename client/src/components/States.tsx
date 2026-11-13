import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export function Spinner({ size = 20 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function PageLoader({ label = 'Cargando información...' }: { label?: string }) {
  return (
    <div className="page-loader">
      <Spinner size={28} />
      <p>{label}</p>
    </div>
  );
}

export function FullPageLoader() {
  return (
    <div className="full-page-loader">
      <div className="loader-brand">
        <span className="brand-mark">
          <Icon name="hospital" size={24} />
        </span>
        <strong>MediCore</strong>
      </div>
      <Spinner size={26} />
    </div>
  );
}

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({
  icon = 'info',
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div className={`empty-state ${compact ? 'empty-compact' : ''}`}>
      <span className="empty-icon">
        <Icon name={icon} size={compact ? 20 : 26} />
      </span>
      <strong>{title}</strong>
      <p>{description}</p>
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="error-state">
      <span className="error-icon">
        <Icon name="alert" size={24} />
      </span>
      <div>
        <strong>No se pudo cargar la información</strong>
        <p>{message}</p>
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <Icon name="refresh" size={16} />
          Reintentar
        </button>
      ) : null}
    </div>
  );
}
