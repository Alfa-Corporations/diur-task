import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import { AuthPage } from "../features/auth/AuthPage";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { DashboardPage } from "../pages/DashboardPage";
import { PasswordRecoveryPage } from "../features/auth/PasswordRecoveryPage";
import { ProfilePage } from "../pages/ProfilePage";
import { AppShell } from "./AppShell";
import { PlaceholderPage } from "../pages/PlaceholderPage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentUser } from "../features/auth/auth.api";
import { currentUserQueryKey } from "../features/auth/auth.keys";
import { sessionExpiredEvent } from "../lib/api";
import { TasksPage } from "../pages/TasksPage";
import { MeetingsPage } from "../pages/MeetingsPage";
import { AgreementsPage } from "../pages/AgreementsPage";
import { ActivitiesPage } from "../pages/ActivitiesPage";
import { PersonalModulePage } from "../pages/PersonalModulePage";
import { CalendarPage } from "../pages/CalendarPage";
import { CommunicationsPage } from "../pages/CommunicationsPage";
import { ReportsPage } from "../pages/ReportsPage";
import { AIAssistantPage } from "../pages/AIAssistantPage";
import { SettingsPage } from "../pages/SettingsPage";
import { AsistentCount } from "../pages/AsistentCount";
import { PlatformAdminPage } from "../pages/PlatformAdminPage";
import { LegalPage } from "../pages/LegalPage";
import { CallingsPage } from "../pages/CallingsPage";

/** Configura las rutas principales de la aplicación. */
export function App() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleSessionExpired = () => {
      queryClient.clear();
      navigate("/login", { replace: true });
    };
    window.addEventListener(sessionExpiredEvent, handleSessionExpired);
    return () => window.removeEventListener(sessionExpiredEvent, handleSessionExpired);
  }, [navigate, queryClient]);

  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/politica-de-privacidad" element={<LegalPage document="privacy" />} />
      <Route path="/terminos-y-condiciones" element={<LegalPage document="terms" />} />
      <Route path="/forgot-password" element={<PasswordRecoveryPage mode="request" />} />
      <Route path="/reset-password" element={<PasswordRecoveryPage mode="reset" />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AuthenticatedShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/administracion" element={<PlatformAdminPage />} />
          <Route path="/configuracion" element={<SettingsPage />} />
          <Route path="/sincronizacion" element={<PlaceholderPage title="Sincronización" />} />
          <Route path="/mi-dia" element={<TasksPage />} />
          <Route path="/pendientes" element={<TasksPage />} />
          <Route path="/calendario" element={<CalendarPage />} />
          <Route path="/reuniones" element={<MeetingsPage />} />
          <Route path="/actas" element={<MeetingsPage />} />
          <Route path="/acuerdos" element={<AgreementsPage />} />
          <Route path="/tareas" element={<TasksPage />} />
          <Route path="/actividades" element={<ActivitiesPage />} />
          <Route path="/llamamientos" element={<CallingsPage />} />
          <Route path="/asistencia" element={<AsistentCount />} />
          <Route path="/comunicaciones" element={<CommunicationsPage />} />
          <Route path="/familia" element={<PersonalModulePage kind="family" />} />
          <Route path="/trabajo" element={<PersonalModulePage kind="work" />} />
          <Route path="/metas" element={<PersonalModulePage kind="goals" />} />
          <Route path="/habitos" element={<PersonalModulePage kind="habits" />} />
          <Route path="/diario" element={<PersonalModulePage kind="diary" />} />
          <Route path="/escrituras" element={<PersonalModulePage kind="scripture" />} />
          <Route path="/biblioteca" element={<PersonalModulePage kind="library" />} />
          <Route path="/informes" element={<ReportsPage />} />
          <Route path="/asistente" element={<AIAssistantPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/** Carga el usuario autenticado y muestra el diseño protegido. */
function AuthenticatedShell() {
  const userQuery = useQuery({
    queryKey: currentUserQueryKey,
    queryFn: getCurrentUser,
  });
  if (!userQuery.data) return null;
  return (
    <AppShell user={userQuery.data}>
      <Outlet />
    </AppShell>
  );
}
