import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdmitPatientModal } from '../components/AdmitPatientModal';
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
import type { ActiveHospitalization, Bed, BedBoard, Hospitalization } from '../types';

export function HospitalizationPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [board, setBoard] = useState<BedBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitBedId, setAdmitBedId] = useState<number | undefined>(undefined);
  const [transferTarget, setTransferTarget] =
    useState<ActiveHospitalization | null>(null);
  const [transferBedId, setTransferBedId] = useState('');
  const [transferError, setTransferError] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [dischargeTarget, setDischargeTarget] =
    useState<ActiveHospitalization | null>(null);
  const [dischargeError, setDischargeError] = useState('');
  const [discharging, setDischarging] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBoard(await api.get<BedBoard>('/hospitalization/board'));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo cargar el tablero de camas.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const availableBeds = useMemo(
    () =>
      (board?.rooms || []).flatMap((room) =>
        room.beds
          .filter((bed) => bed.status === 'disponible')
          .map((bed) => ({ ...bed, roomLabel: room.name })),
      ),
    [board],
  );

  const openAdmit = (bedId?: number) => {
    setAdmitBedId(bedId);
    setAdmitOpen(true);
  };

  const handleAdmitted = (hospitalization: Hospitalization) => {
    setAdmitOpen(false);
    toast.success(
      `${hospitalization.patientName} ingresó en la cama ${hospitalization.bedCode}.`,
    );
    void load();
  };

  const openTransfer = (bed: Bed) => {
    const target = board?.active.find(
      (item) => item.id === bed.hospitalizationId,
    );
    if (!target) return;
    setTransferTarget(target);
    setTransferBedId('');
    setTransferError('');
  };

  const handleTransfer = async () => {
    if (!transferTarget) return;
    if (!transferBedId) {
      setTransferError('Selecciona una cama disponible.');
      return;
    }

    setTransferring(true);
    setTransferError('');
    try {
      const updated = await api.post<Hospitalization>(
        `/hospitalization/${transferTarget.id}/transfer`,
        { bedId: Number(transferBedId) },
      );
      setTransferTarget(null);
      toast.success(`Paciente trasladado a la cama ${updated.bedCode}.`);
      void load();
    } catch (requestError) {
      setTransferError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo trasladar al paciente.',
      );
    } finally {
      setTransferring(false);
    }
  };

  const handleDischarge = async () => {
    if (!dischargeTarget) return;

    setDischarging(true);
    setDischargeError('');
    try {
      await api.post<Hospitalization>(
        `/hospitalization/${dischargeTarget.id}/discharge`,
        {},
      );
      setDischargeTarget(null);
      toast.success(
        `${dischargeTarget.patientName} recibió el alta. La cama ${dischargeTarget.bedCode} quedó disponible.`,
      );
      void load();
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

  if (loading && !board) return <PageLoader label="Cargando hospitalización..." />;
  if (error && !board) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!board) return null;

  const canManage = can.manageHospitalization(user?.role);
  const canDischarge = can.dischargePatient(user?.role);

  return (
    <div className="hospitalization-page">
      <PageHeader
        eyebrow="Sprint 4 · Hospitalización"
        title="Hospitalización"
        subtitle="Habitaciones, camas, traslados y altas de pacientes."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void load()}
              disabled={loading}
            >
              <Icon name="refresh" size={17} />
              Actualizar
            </button>
            {canManage ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openAdmit()}
                disabled={!availableBeds.length}
              >
                <Icon name="bed" size={18} />
                Ingresar paciente
              </button>
            ) : null}
          </>
        }
      />

      <section className="stats-grid">
        <StatCard
          label="Camas totales"
          value={board.stats.totalBeds}
          hint="Capacidad instalada"
          icon="bed"
          tone="teal"
        />
        <StatCard
          label="Camas disponibles"
          value={board.stats.availableBeds}
          hint="Listas para un ingreso"
          icon="check"
          tone="blue"
        />
        <StatCard
          label="Camas ocupadas"
          value={board.stats.occupiedBeds}
          hint={`${board.active.length} pacientes hospitalizados`}
          icon="activity"
          tone="amber"
        />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Mapa de camas</h2>
            <p>Disponibilidad por habitación y piso.</p>
          </div>
          <span className="panel-count">
            {board.stats.availableBeds} libres
          </span>
        </div>

        {board.rooms.length ? (
          <div className="rooms-grid">
            {board.rooms.map((room) => (
              <article key={room.id} className="room-card">
                <header className="room-header">
                  <div>
                    <strong>Habitación {room.name}</strong>
                    <span>{room.floor ? `Piso ${room.floor}` : 'Sin piso'}</span>
                  </div>
                  <span className="panel-count">
                    {room.beds.filter((bed) => bed.status === 'disponible').length}/
                    {room.beds.length}
                  </span>
                </header>

                <div className="beds-grid">
                  {room.beds.map((bed) => (
                    <div
                      key={bed.id}
                      className={`bed-card ${
                        bed.status === 'disponible' ? 'bed-free' : 'bed-occupied'
                      }`}
                    >
                      <div className="bed-card-head">
                        <span className="bed-code">
                          <Icon name="bed" size={16} />
                          {bed.code}
                        </span>
                        <span
                          className={`badge availability-badge ${
                            bed.status === 'disponible'
                              ? 'availability-available'
                              : 'availability-busy'
                          }`}
                        >
                          <span className="badge-dot" />
                          {bed.status === 'disponible' ? 'Disponible' : 'Ocupada'}
                        </span>
                      </div>

                      {bed.hospitalizationId ? (
                        <>
                          <Link
                            to={`/pacientes/${bed.patientId}`}
                            className="bed-patient"
                          >
                            {bed.patientName}
                          </Link>
                          <span className="bed-meta">
                            {bed.medicalRecordNumber} · {bed.patientAge} años
                          </span>
                          <span className="bed-meta">
                            Ingreso: {formatDateTime(bed.admittedAt)}
                          </span>
                          <div className="bed-actions">
                            {canManage ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openTransfer(bed)}
                              >
                                <Icon name="transfer" size={14} />
                                Trasladar
                              </button>
                            ) : null}
                            {canDischarge ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => {
                                  const target = board.active.find(
                                    (item) => item.id === bed.hospitalizationId,
                                  );
                                  if (target) {
                                    setDischargeTarget(target);
                                    setDischargeError('');
                                  }
                                }}
                              >
                                <Icon name="logout" size={14} />
                                Alta
                              </button>
                            ) : null}
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="bed-meta">Lista para un ingreso.</span>
                          {canManage ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openAdmit(bed.id)}
                            >
                              <Icon name="plus" size={14} />
                              Ingresar
                            </button>
                          ) : null}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="bed"
            title="Sin habitaciones registradas"
            description="Ejecuta npm run db:reset para restaurar las habitaciones de demostración."
          />
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Pacientes hospitalizados</h2>
            <p>Seguimiento de estancia y acciones de traslado o alta.</p>
          </div>
          <span className="panel-count">{board.active.length} activos</span>
        </div>

        {board.active.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Cama</th>
                  <th>Episodio</th>
                  <th>Motivo</th>
                  <th>Ingreso</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {board.active.map((hospitalization) => (
                  <tr key={hospitalization.id}>
                    <td>
                      <Link
                        to={`/pacientes/${hospitalization.patientId}`}
                        className="person-cell"
                      >
                        <span>
                          <strong>{hospitalization.patientName}</strong>
                          <small>{hospitalization.medicalRecordNumber}</small>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <strong className="cell-strong">
                        {hospitalization.bedCode}
                      </strong>
                      <small className="cell-sub">
                        Hab. {hospitalization.roomName}
                      </small>
                    </td>
                    <td>{hospitalization.episodeNumber}</td>
                    <td className="reason-cell">{hospitalization.reason}</td>
                    <td>{formatDateTime(hospitalization.admittedAt)}</td>
                    <td className="cell-action">
                      <div className="row-actions">
                        {canManage ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setTransferTarget(hospitalization);
                              setTransferBedId('');
                              setTransferError('');
                            }}
                          >
                            <Icon name="transfer" size={14} />
                            Trasladar
                          </button>
                        ) : null}
                        {canDischarge ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setDischargeTarget(hospitalization);
                              setDischargeError('');
                            }}
                          >
                            <Icon name="logout" size={14} />
                            Alta
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            compact
            icon="bed"
            title="Sin pacientes hospitalizados"
            description="Usa «Ingresar paciente» para asignar una cama disponible."
          />
        )}
      </section>

      <AdmitPatientModal
        open={admitOpen}
        onClose={() => setAdmitOpen(false)}
        onAdmitted={handleAdmitted}
        bedId={admitBedId}
      />

      <Modal
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title="Trasladar paciente"
        subtitle={
          transferTarget
            ? `${transferTarget.patientName} · cama actual ${transferTarget.bedCode}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setTransferTarget(null)}
              disabled={transferring}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleTransfer()}
              disabled={transferring || !availableBeds.length}
            >
              {transferring ? <Spinner size={17} /> : <Icon name="transfer" size={18} />}
              Confirmar traslado
            </button>
          </>
        }
      >
        {transferError ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{transferError}</span>
          </div>
        ) : null}

        <label className="field">
          <span>Nueva cama *</span>
          <select
            value={transferBedId}
            onChange={(event) => setTransferBedId(event.target.value)}
          >
            <option value="">Selecciona una cama disponible</option>
            {availableBeds.map((bed) => (
              <option key={bed.id} value={bed.id}>
                Habitación {bed.roomLabel} · Cama {bed.code}
              </option>
            ))}
          </select>
          <small>{availableBeds.length} camas disponibles.</small>
        </label>
      </Modal>

      <Modal
        open={Boolean(dischargeTarget)}
        onClose={() => setDischargeTarget(null)}
        title="Registrar alta hospitalaria"
        subtitle={
          dischargeTarget
            ? `${dischargeTarget.patientName} · cama ${dischargeTarget.bedCode}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDischargeTarget(null)}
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
