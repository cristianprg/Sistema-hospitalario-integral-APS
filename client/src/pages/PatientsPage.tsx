import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { can } from '../lib/permissions';
import type { Patient } from '../types';

export function PatientsPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const delay = search ? 300 : 0;

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const query = search.trim()
          ? `?search=${encodeURIComponent(search.trim())}`
          : '';
        const data = await api.get<Patient[]>(`/patients${query}`);
        if (active) setPatients(data);
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'No se pudieron cargar los pacientes.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }, delay);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, reloadKey]);

  return (
    <div className="patients-page">
      <PageHeader
        eyebrow="Admisiones"
        title="Pacientes"
        subtitle="Consulta, registra y actualiza la información de los pacientes."
        actions={
          can.managePatients(user?.role) ? (
            <Link to="/pacientes/nuevo" className="btn btn-primary">
              <Icon name="plus" size={18} />
              Registrar paciente
            </Link>
          ) : null
        }
      />

      <div className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-box">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, documento o historia clínica"
              aria-label="Buscar pacientes"
            />
            {search ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
              >
                <Icon name="close" size={15} />
              </button>
            ) : null}
          </div>
          <span className="table-count">
            {loading ? 'Buscando...' : `${patients.length} pacientes`}
          </span>
        </div>

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => setReloadKey((value) => value + 1)}
          />
        ) : loading ? (
          <div className="table-loading">
            <Spinner size={24} />
            <p>Cargando pacientes...</p>
          </div>
        ) : patients.length === 0 ? (
          <EmptyState
            icon="patients"
            title={search ? 'No encontramos coincidencias' : 'Aún no hay pacientes'}
            description={
              search
                ? 'Prueba con otro nombre, documento o número de historia clínica.'
                : 'Registra el primer paciente para iniciar el flujo de admisiones.'
            }
            action={
              search ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSearch('')}
                >
                  Limpiar búsqueda
                </button>
              ) : can.managePatients(user?.role) ? (
                <Link to="/pacientes/nuevo" className="btn btn-primary btn-sm">
                  <Icon name="plus" size={17} />
                  Registrar paciente
                </Link>
              ) : null
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table patients-table">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Documento</th>
                  <th>Edad / Sexo</th>
                  <th>Contacto</th>
                  <th>Episodios abiertos</th>
                  <th>Registro</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <Link
                        to={`/pacientes/${patient.id}`}
                        className="person-cell"
                      >
                        <Avatar
                          name={`${patient.firstName} ${patient.lastName}`}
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
                      <span className="cell-strong">{patient.age} años</span>
                      <small className="cell-sub">{patient.sex}</small>
                    </td>
                    <td>
                      <span className="cell-strong">
                        {patient.phone || 'Sin teléfono'}
                      </span>
                      <small className="cell-sub">
                        {patient.email || 'Sin correo'}
                      </small>
                    </td>
                    <td>
                      <span
                        className={`count-pill ${
                          patient.openEpisodes ? 'count-active' : ''
                        }`}
                      >
                        {patient.openEpisodes}
                      </span>
                    </td>
                    <td>{formatDate(patient.createdAt)}</td>
                    <td className="cell-action">
                      <Link
                        to={`/pacientes/${patient.id}`}
                        className="btn btn-ghost btn-sm"
                      >
                        Ver detalle
                        <Icon name="arrow-right" size={15} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
