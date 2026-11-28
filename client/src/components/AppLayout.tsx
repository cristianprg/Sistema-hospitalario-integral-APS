import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleLabels } from '../lib/format';
import type { Role } from '../types';
import { Avatar } from './Avatar';
import { Icon, type IconName } from './Icon';

const navigation: Array<{
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  roles?: Role[];
}> = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/pacientes', label: 'Pacientes', icon: 'patients' },
  { to: '/urgencias', label: 'Urgencias', icon: 'emergency' },
  { to: '/hospitalizacion', label: 'Hospitalización', icon: 'bed' },
  { to: '/laboratorio', label: 'Laboratorio', icon: 'flask' },
  { to: '/farmacia', label: 'Farmacia', icon: 'pill' },
  { to: '/notificaciones', label: 'Notificaciones', icon: 'bell' },
  { to: '/auditoria', label: 'Auditoría', icon: 'audit', roles: ['admin'] },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (!user) return null;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <Icon name="hospital" size={23} />
          </span>
          <div>
            <strong>MediCore</strong>
            <span>Gestión hospitalaria</span>
          </div>
        </div>

        <div className="sidebar-section-label">Gestión clínica</div>
        <nav className="sidebar-nav">
          {navigation
            .filter((item) => !item.roles || item.roles.includes(user.role))
            .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-note">
          <span className="sidebar-note-dot" />
          <p>
            Entorno académico
            <span>Datos ficticios · v1.0</span>
          </p>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <Avatar name={user.fullName} size="sm" />
            <div>
              <strong>{user.fullName}</strong>
              <span>{roleLabels[user.role]}</span>
            </div>
          </div>
          <button type="button" className="logout-button" onClick={logout}>
            <Icon name="logout" size={18} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú"
        />
      ) : null}

      <div className="main-area">
        <header className="mobile-topbar">
          <button
            type="button"
            className="icon-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
          >
            <Icon name="menu" size={22} />
          </button>
          <div className="mobile-brand">
            <span className="brand-mark brand-mark-sm">
              <Icon name="hospital" size={16} />
            </span>
            <strong>MediCore</strong>
          </div>
          <Avatar name={user.fullName} size="sm" />
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
