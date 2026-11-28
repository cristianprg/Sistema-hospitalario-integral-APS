import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, PageLoader } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { can } from '../lib/permissions';
import type { AuditEntry } from '../types';

export function AuditPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEntries(await api.get<AuditEntry[]>('/audit'));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo cargar la auditoría.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (can.viewAudit(user?.role)) void load();
    else setLoading(false);
  }, [load, user?.role]);

  if (!can.viewAudit(user?.role)) {
    return (
      <ErrorState message="Solo el administrador puede consultar la auditoría del sistema." />
    );
  }

  if (loading) return <PageLoader label="Cargando auditoría..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="audit-page">
      <PageHeader
        eyebrow="Control del sistema"
        title="Auditoría"
        subtitle="Registro básico de usuario, acción, módulo y fecha/hora."
        actions={
          <button type="button" className="btn btn-secondary" onClick={() => void load()}>
            <Icon name="refresh" size={17} />
            Actualizar
          </button>
        }
      />

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Últimas acciones</h2>
            <p>{entries.length} registros más recientes.</p>
          </div>
          <span className="panel-count">Solo administrador</span>
        </div>

        {entries.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha / hora</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Módulo</th>
                  <th>Recurso</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateTime(entry.createdAt)}</td>
                    <td>
                      <strong className="cell-strong">
                        {entry.userFullName || entry.username || 'Sistema'}
                      </strong>
                      {entry.username ? (
                        <small className="cell-sub">{entry.username}</small>
                      ) : null}
                    </td>
                    <td>{entry.action}</td>
                    <td>
                      <span className="badge type-consulta">{entry.module}</span>
                    </td>
                    <td>
                      {entry.resource || '—'}
                      {entry.resourceId ? (
                        <small className="cell-sub">#{entry.resourceId}</small>
                      ) : null}
                    </td>
                    <td className="reason-cell">{entry.detail || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="audit"
            title="Sin registros de auditoría"
            description="Las acciones sobre pacientes, urgencias y servicios aparecerán aquí."
          />
        )}
      </section>
    </div>
  );
}
