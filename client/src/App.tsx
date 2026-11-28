import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AuditPage } from './pages/AuditPage';
import { DashboardPage } from './pages/DashboardPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { HospitalizationPage } from './pages/HospitalizationPage';
import { LaboratoryPage } from './pages/LaboratoryPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { PatientFormPage } from './pages/PatientFormPage';
import { PatientsPage } from './pages/PatientsPage';
import { PharmacyPage } from './pages/PharmacyPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="pacientes" element={<PatientsPage />} />
                <Route
                  path="pacientes/nuevo"
                  element={<PatientFormPage mode="create" />}
                />
                <Route path="pacientes/:id" element={<PatientDetailPage />} />
                <Route
                  path="pacientes/:id/editar"
                  element={<PatientFormPage mode="edit" />}
                />
                <Route path="urgencias" element={<EmergencyPage />} />
                <Route path="hospitalizacion" element={<HospitalizationPage />} />
                <Route path="laboratorio" element={<LaboratoryPage />} />
                <Route path="farmacia" element={<PharmacyPage />} />
                <Route path="notificaciones" element={<NotificationsPage />} />
                <Route path="auditoria" element={<AuditPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
