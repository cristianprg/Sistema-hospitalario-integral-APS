import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';

const DEMO_USERS: Array<{
  username: string;
  password: string;
  label: string;
  role: Role;
}> = [
  { username: 'admin', password: 'admin123', label: 'Administrador', role: 'admin' },
  {
    username: 'admisiones',
    password: 'admisiones123',
    label: 'Admisiones',
    role: 'admisiones',
  },
  { username: 'medico', password: 'medico123', label: 'Médico', role: 'medico' },
  {
    username: 'urgencias',
    password: 'urgencias123',
    label: 'Urgencias',
    role: 'urgencias',
  },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const from = (location.state as { from?: string } | null)?.from || '/';

  if (user) return <Navigate to={from} replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Ingresa tu usuario y contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo iniciar sesión.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-shell">
      <section className="login-brand-panel">
        <div className="login-brand-top">
          <span className="brand-mark brand-mark-lg">
            <Icon name="hospital" size={28} />
          </span>
          <div>
            <strong>MediCore</strong>
            <span>Sistema integral de gestión hospitalaria</span>
          </div>
        </div>

        <div className="login-hero">
          <span className="login-eyebrow">Proyecto académico · Sprints 1–4</span>
          <h1>Atención organizada, decisiones oportunas.</h1>
          <p>
            Un avance funcional para gestionar admisiones, episodios, la cola de
            urgencias y la hospitalización de pacientes con recursos limitados.
          </p>

          <ul className="login-features">
            <li>
              <span>
                <Icon name="patients" size={18} />
              </span>
              <div>
                <strong>Admisiones centralizadas</strong>
                <p>Registro de pacientes e historial básico de episodios.</p>
              </div>
            </li>
            <li>
              <span>
                <Icon name="emergency" size={18} />
              </span>
              <div>
                <strong>Triaje con prioridades</strong>
                <p>Cola ordenada por nivel de emergencia y hora de ingreso.</p>
              </div>
            </li>
            <li>
              <span>
                <Icon name="doctor" size={18} />
              </span>
              <div>
                <strong>Recursos limitados</strong>
                <p>Asignación de médicos disponibles y seguimiento de estados.</p>
              </div>
            </li>
            <li>
              <span>
                <Icon name="bed" size={18} />
              </span>
              <div>
                <strong>Hospitalización y altas</strong>
                <p>Camas disponibles, traslados y atenciones médicas básicas.</p>
              </div>
            </li>
          </ul>
        </div>

        <p className="login-disclaimer">
          Todos los datos utilizados son ficticios y tienen fines demostrativos.
        </p>
      </section>

      <section className="login-form-panel">
        <div className="login-mobile-brand">
          <span className="brand-mark brand-mark-sm">
            <Icon name="hospital" size={17} />
          </span>
          <strong>MediCore</strong>
        </div>
        <div className="login-card">
          <div className="login-card-header">
            <span className="login-lock">
              <Icon name="shield" size={22} />
            </span>
            <h2>Iniciar sesión</h2>
            <p>Accede con una cuenta de demostración.</p>
          </div>

          {error ? (
            <div className="form-alert" role="alert">
              <Icon name="alert" size={18} />
              <span>{error}</span>
            </div>
          ) : null}

          <form className="login-form" onSubmit={handleSubmit}>
            <label className="field">
              <span>Usuario</span>
              <input
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Ej. admin"
                autoComplete="username"
                autoFocus
              />
            </label>

            <label className="field">
              <span>Contraseña</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Ingresa tu contraseña"
                autoComplete="current-password"
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={submitting}
            >
              {submitting ? <Spinner size={18} /> : <Icon name="logout" size={18} />}
              {submitting ? 'Validando...' : 'Ingresar al sistema'}
            </button>
          </form>

          <div className="demo-divider">
            <span>Cuentas de demostración</span>
          </div>

          <div className="demo-users">
            {DEMO_USERS.map((demo) => (
              <button
                key={demo.username}
                type="button"
                className={`demo-user ${
                  username === demo.username ? 'selected' : ''
                }`}
                onClick={() => {
                  setUsername(demo.username);
                  setPassword(demo.password);
                  setError('');
                }}
              >
                <span className={`demo-dot demo-${demo.role}`} />
                <span>
                  <strong>{demo.label}</strong>
                  <small>
                    {demo.username} / {demo.password}
                  </small>
                </span>
              </button>
            ))}
          </div>

          <p className="login-help">
            <Icon name="info" size={15} />
            Selecciona una cuenta para completar las credenciales automáticamente.
          </p>
        </div>
      </section>
    </div>
  );
}
