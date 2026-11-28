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
  Medication,
  MedicationMovement,
  Patient,
} from '../types';

export function PharmacyPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [movements, setMovements] = useState<MedicationMovement[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [presentation, setPresentation] = useState('');
  const [unit, setUnit] = useState('unidad');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const [movementTarget, setMovementTarget] = useState<Medication | null>(null);
  const [movementType, setMovementType] = useState<'entrada' | 'salida'>('salida');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [movementPatientId, setMovementPatientId] = useState('');
  const [savingMovement, setSavingMovement] = useState(false);
  const [movementError, setMovementError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [medicationData, movementData, patientData] = await Promise.all([
        api.get<Medication[]>('/pharmacy/medications'),
        api.get<MedicationMovement[]>('/pharmacy/movements'),
        api.get<Patient[]>('/patients'),
      ]);
      setMedications(medicationData);
      setMovements(movementData);
      setPatients(patientData);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo cargar la farmacia.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const lowStock = medications.filter((medication) => medication.lowStock);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return medications;
    return medications.filter(
      (medication) =>
        medication.name.toLowerCase().includes(term) ||
        (medication.presentation || '').toLowerCase().includes(term),
    );
  }, [medications, search]);

  const openNew = () => {
    setName('');
    setPresentation('');
    setUnit('unidad');
    setStock('0');
    setMinStock('5');
    setFormError('');
    setNewOpen(true);
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Indica el nombre del medicamento.');
      return;
    }

    setCreating(true);
    try {
      await api.post<Medication>('/pharmacy/medications', {
        name: name.trim(),
        presentation: presentation.trim() || undefined,
        unit: unit.trim() || 'unidad',
        stock: Number(stock),
        minStock: Number(minStock),
      });
      setNewOpen(false);
      toast.success('Medicamento agregado al inventario.');
      await load(true);
    } catch (requestError) {
      setFormError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar el medicamento.',
      );
    } finally {
      setCreating(false);
    }
  };

  const openMovement = (medication: Medication) => {
    setMovementTarget(medication);
    setMovementType('salida');
    setQuantity('1');
    setReason('');
    setMovementPatientId('');
    setMovementError('');
  };

  const handleMovement = async () => {
    if (!movementTarget) return;
    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      setMovementError('La cantidad debe ser un entero mayor que cero.');
      return;
    }

    setSavingMovement(true);
    setMovementError('');
    try {
      await api.post<Medication>(
        `/pharmacy/medications/${movementTarget.id}/movements`,
        {
          type: movementType,
          quantity: parsedQuantity,
          reason: reason.trim() || undefined,
          ...(movementType === 'salida' && movementPatientId
            ? { patientId: Number(movementPatientId) }
            : {}),
        },
      );
      setMovementTarget(null);
      toast.success(
        movementType === 'entrada'
          ? 'Entrada de inventario registrada.'
          : 'Dispensación registrada.',
      );
      await load(true);
    } catch (requestError) {
      setMovementError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo registrar el movimiento.',
      );
    } finally {
      setSavingMovement(false);
    }
  };

  if (loading) return <PageLoader label="Cargando farmacia..." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="pharmacy-page">
      <PageHeader
        eyebrow="Servicios de apoyo"
        title="Farmacia"
        subtitle="Inventario mínimo de medicamentos, entradas y dispensación."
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
            {can.managePharmacy(user?.role) ? (
              <button type="button" className="btn btn-primary" onClick={openNew}>
                <Icon name="plus" size={18} />
                Nuevo medicamento
              </button>
            ) : null}
          </>
        }
      />

      <section className="stats-grid pharmacy-stats">
        <StatCard
          label="Medicamentos"
          value={medications.length}
          hint="Ítems activos en inventario"
          icon="pill"
          tone="teal"
        />
        <StatCard
          label="Inventario bajo"
          value={lowStock.length}
          hint="En o por debajo del mínimo"
          icon="alert"
          tone="red"
        />
        <StatCard
          label="Movimientos recientes"
          value={movements.length}
          hint="Entradas y salidas registradas"
          icon="transfer"
          tone="blue"
        />
      </section>

      {lowStock.length ? (
        <div className="inline-alert">
          <Icon name="alert" size={19} />
          <div>
            <strong>Medicamentos con inventario bajo</strong>
            <span>{lowStock.map((item) => item.name).join(', ')}.</span>
          </div>
        </div>
      ) : null}

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Inventario</h2>
            <p>Stock actual y mínimo definido por medicamento.</p>
          </div>
          <label className="search-field">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar medicamento..."
              aria-label="Buscar medicamento"
            />
          </label>
        </div>

        {filtered.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Medicamento</th>
                  <th>Presentación</th>
                  <th>Stock</th>
                  <th>Mínimo</th>
                  <th>Estado</th>
                  <th>Actualizado</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((medication) => (
                  <tr key={medication.id}>
                    <td>
                      <strong className="cell-strong">{medication.name}</strong>
                      <small className="cell-sub">{medication.unit}</small>
                    </td>
                    <td>{medication.presentation || '—'}</td>
                    <td>
                      <strong className="cell-strong">{medication.stock}</strong>{' '}
                      {medication.unit}
                    </td>
                    <td>{medication.minStock}</td>
                    <td>
                      <span
                        className={`badge ${
                          medication.lowStock
                            ? 'priority-alta'
                            : 'availability-available'
                        }`}
                      >
                        <span className="badge-dot" />
                        {medication.lowStock ? 'Bajo' : 'Disponible'}
                      </span>
                    </td>
                    <td>{formatDateTime(medication.updatedAt)}</td>
                    <td className="cell-action">
                      {can.dispenseMedication(user?.role) ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openMovement(medication)}
                        >
                          <Icon name="transfer" size={14} />
                          Movimiento
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="pill"
            title="Sin medicamentos"
            description="Agrega el primer medicamento al inventario."
          />
        )}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Movimientos recientes</h2>
            <p>Últimas entradas y dispensaciones registradas.</p>
          </div>
        </div>

        {movements.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Medicamento</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                  <th>Paciente</th>
                  <th>Registrado por</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{formatDateTime(movement.createdAt)}</td>
                    <td>{movement.medicationName}</td>
                    <td>
                      <span
                        className={`badge ${
                          movement.type === 'entrada'
                            ? 'availability-available'
                            : 'status-en_atencion'
                        }`}
                      >
                        {movement.type === 'entrada' ? 'Entrada' : 'Salida'}
                      </span>
                    </td>
                    <td>
                      {movement.type === 'entrada' ? '+' : '−'}
                      {movement.quantity} {movement.unit}
                    </td>
                    <td>
                      {movement.firstName
                        ? `${movement.firstName} ${movement.lastName}`
                        : '—'}
                    </td>
                    <td>{movement.createdByName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            compact
            icon="transfer"
            title="Sin movimientos"
            description="Las entradas y salidas de inventario aparecerán aquí."
          />
        )}
      </section>

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Nuevo medicamento"
        subtitle="Registra un ítem básico del inventario."
        wide
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setNewOpen(false)}
              disabled={creating}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="new-medication-form"
              className="btn btn-primary"
              disabled={creating}
            >
              {creating ? <Spinner size={17} /> : <Icon name="pill" size={18} />}
              Guardar medicamento
            </button>
          </>
        }
      >
        <form id="new-medication-form" className="modal-form" onSubmit={handleCreate}>
          {formError ? (
            <div className="form-alert" role="alert">
              <Icon name="alert" size={18} />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="form-grid">
            <label className="field">
              <span>Nombre *</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ej. Paracetamol"
                maxLength={120}
                required
              />
            </label>
            <label className="field">
              <span>Presentación</span>
              <input
                type="text"
                value={presentation}
                onChange={(event) => setPresentation(event.target.value)}
                placeholder="Ej. Tableta 500 mg"
                maxLength={120}
              />
            </label>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Unidad</span>
              <input
                type="text"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
                maxLength={30}
              />
            </label>
            <label className="field">
              <span>Stock inicial</span>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(event) => setStock(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Stock mínimo</span>
              <input
                type="number"
                min="0"
                value={minStock}
                onChange={(event) => setMinStock(event.target.value)}
              />
            </label>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(movementTarget)}
        onClose={() => setMovementTarget(null)}
        title="Movimiento de inventario"
        subtitle={
          movementTarget
            ? `${movementTarget.name} · stock actual ${movementTarget.stock} ${movementTarget.unit}`
            : undefined
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setMovementTarget(null)}
              disabled={savingMovement}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleMovement()}
              disabled={savingMovement}
            >
              {savingMovement ? <Spinner size={17} /> : <Icon name="transfer" size={18} />}
              Registrar movimiento
            </button>
          </>
        }
      >
        {movementError ? (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <span>{movementError}</span>
          </div>
        ) : null}

        <div className="form-grid">
          <label className="field">
            <span>Tipo *</span>
            <select
              value={movementType}
              onChange={(event) =>
                setMovementType(event.target.value as 'entrada' | 'salida')
              }
            >
              <option value="salida">Salida / dispensación</option>
              <option value="entrada">Entrada / reposición</option>
            </select>
          </label>
          <label className="field">
            <span>Cantidad *</span>
            <input
              type="number"
              min="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </label>
        </div>

        {movementType === 'salida' ? (
          <label className="field">
            <span>Paciente</span>
            <select
              value={movementPatientId}
              onChange={(event) => setMovementPatientId(event.target.value)}
            >
              <option value="">Sin paciente asociado</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.firstName} {patient.lastName} · {patient.medicalRecordNumber}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <label className="field">
          <span>Motivo</span>
          <input
            type="text"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ej. Reposición de stock o indicación médica."
            maxLength={200}
          />
        </label>
      </Modal>
    </div>
  );
}
