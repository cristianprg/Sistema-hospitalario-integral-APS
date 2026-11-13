import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { PatientForm } from '../components/PatientForm';
import { ErrorState, PageLoader } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { can } from '../lib/permissions';
import type { Patient, PatientPayload } from '../types';

export function PatientFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { id } = useParams();
  const patientId = Number(id);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode !== 'edit') return;

    if (!Number.isInteger(patientId) || patientId <= 0) {
      setLoadError('Paciente no válido.');
      setLoading(false);
      return;
    }

    let active = true;
    api
      .get<Patient>(`/patients/${patientId}`)
      .then((data) => {
        if (active) setPatient(data);
      })
      .catch((requestError) => {
        if (active) {
          setLoadError(
            requestError instanceof Error
              ? requestError.message
              : 'No se pudo cargar el paciente.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, patientId]);

  if (user && !can.managePatients(user.role)) {
    return <Navigate to="/pacientes" replace />;
  }

  const handleSubmit = async (payload: PatientPayload) => {
    setSubmitting(true);
    setError('');
    try {
      if (mode === 'create') {
        const created = await api.post<Patient>('/patients', payload);
        toast.success('Paciente registrado correctamente.');
        navigate(`/pacientes/${created.id}`, { replace: true });
      } else {
        const updated = await api.put<Patient>(
          `/patients/${patientId}`,
          payload,
        );
        toast.success('Datos del paciente actualizados.');
        navigate(`/pacientes/${updated.id}`, { replace: true });
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo guardar el paciente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const backTo =
    mode === 'edit' && Number.isInteger(patientId)
      ? `/pacientes/${patientId}`
      : '/pacientes';

  return (
    <div className="patient-form-page">
      <Link to={backTo} className="back-link">
        <Icon name="back" size={16} />
        {mode === 'edit' ? 'Volver al detalle' : 'Volver a pacientes'}
      </Link>

      <PageHeader
        eyebrow="Admisiones"
        title={mode === 'create' ? 'Registrar paciente' : 'Editar paciente'}
        subtitle={
          mode === 'create'
            ? 'Completa los datos básicos para aperturar la historia clínica.'
            : 'Actualiza la información registrada del paciente.'
        }
      />

      {loading ? (
        <PageLoader label="Cargando datos del paciente..." />
      ) : loadError ? (
        <ErrorState message={loadError} />
      ) : (
        <PatientForm
          mode={mode}
          initial={patient || undefined}
          submitting={submitting}
          error={error}
          onSubmit={(payload) => void handleSubmit(payload)}
          onCancel={() => navigate(backTo)}
        />
      )}
    </div>
  );
}
