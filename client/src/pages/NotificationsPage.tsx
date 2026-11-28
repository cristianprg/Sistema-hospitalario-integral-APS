import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, PageLoader, Spinner } from '../components/States';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import type { InternalNotification } from '../types';

const typeClasses: Record<InternalNotification['type'], string> = {
  info: 'status-en_atencion',
  alerta: 'priority-alta',
  exito: 'availability-available',
};

const typeLabels: Record<InternalNotification['type'], string> = {
  info: 'Información',
  alerta: 'Alerta',
  exito: 'Completado',
};

export function NotificationsPage() {
  const toast = useToast();
  const [notifications, setNotifications] = useState<InternalNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      setNotifications(
        await api.get<InternalNotification[]>(
          `/notifications${unreadOnly ? '?unread=1' : ''}`,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudieron cargar las notificaciones.',
      );
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications],
  );

  const markRead = async (notification: InternalNotification) => {
    if (notification.isRead) return;
    setBusy(true);
    try {
      await api.patch(`/notifications/${notification.id}/read`, {});
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, isRead: true } : item,
        ),
      );
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo marcar la notificación.',
      );
    } finally {
      setBusy(false);
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    try {
      await api.post('/notifications/read-all', {});
      toast.success('Todas las notificaciones fueron marcadas como leídas.');
      await load(true);
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudieron actualizar las notificaciones.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoader label="Cargando notificaciones..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="notifications-page">
      <PageHeader
        eyebrow="Comunicación interna"
        title="Notificaciones"
        subtitle="Avisos generados por urgencias, laboratorio, farmacia y hospitalización."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void load(true)}
              disabled={busy}
            >
              <Icon name="refresh" size={17} />
              Actualizar
            </button>
            {unreadCount ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void markAllRead()}
                disabled={busy}
              >
                {busy ? <Spinner size={17} /> : <Icon name="check" size={18} />}
                Marcar todas como leídas
              </button>
            ) : null}
          </>
        }
      />

      <div className="board-toolbar">
        <label className="inline-select">
          <span>Mostrar</span>
          <select
            value={unreadOnly ? 'unread' : 'all'}
            onChange={(event) => setUnreadOnly(event.target.value === 'unread')}
          >
            <option value="all">Todas</option>
            <option value="unread">Solo no leídas</option>
          </select>
        </label>
        <span className="sync-note">
          {unreadCount} sin leer en la vista actual
        </span>
      </div>

      {notifications.length ? (
        <div className="notification-list">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className={`notification-item ${
                notification.isRead ? '' : 'notification-unread'
              }`}
            >
              <span className="notification-icon">
                <Icon
                  name={
                    notification.type === 'alerta'
                      ? 'alert'
                      : notification.type === 'exito'
                        ? 'check'
                        : 'bell'
                  }
                  size={19}
                />
              </span>
              <div className="notification-body">
                <header>
                  <strong>{notification.title}</strong>
                  <span
                    className={`badge ${typeClasses[notification.type]}`}
                  >
                    {typeLabels[notification.type]}
                  </span>
                </header>
                <p>{notification.message}</p>
                <div className="notification-meta">
                  <span>
                    <Icon name="calendar" size={13} />
                    {formatDateTime(notification.createdAt)}
                  </span>
                  {notification.module ? (
                    <span>
                      <Icon name="clipboard" size={13} />
                      {notification.module}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="notification-actions">
                {notification.link ? (
                  <Link
                    to={notification.link}
                    className="btn btn-secondary btn-sm"
                    onClick={() => void markRead(notification)}
                  >
                    Abrir
                    <Icon name="arrow-right" size={14} />
                  </Link>
                ) : null}
                {!notification.isRead ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void markRead(notification)}
                    disabled={busy}
                  >
                    Marcar leída
                  </button>
                ) : (
                  <span className="muted-text">Leída</span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="bell"
          title="Sin notificaciones"
          description={
            unreadOnly
              ? 'No hay notificaciones pendientes de lectura.'
              : 'Los avisos internos aparecerán aquí cuando ocurra un evento relevante.'
          }
        />
      )}
    </div>
  );
}
