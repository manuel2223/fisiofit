import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AppShell from './components/AppShell';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistroPage from './pages/RegistroPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import RutaProtegida from './components/RutaProtegida';
import RutaProtegidaFisio from './components/RutaProtegidaFisio';
import RutaProtegidaAdmin from './components/RutaProtegidaAdmin';

// Carga diferida (Code Splitting) para mantener el bundle inicial ligero
const ReservarCitaPage = lazy(() => import('./pages/ReservarCitaPage'));
const MisRutinasPage = lazy(() => import('./pages/MisRutinasPage'));
const MiCuentaPage = lazy(() => import('./pages/MiCuentaPage'));
const EjercicioEntrenamientoPage = lazy(() => import('./pages/EjercicioEntrenamientoPage'));
const FisioDashboardPage = lazy(() => import('./pages/FisioDashboardPage'));
const AsignarRutinaPage = lazy(() => import('./pages/AsignarRutinaPage'));
const FisioBibliotecaPage = lazy(() => import('./pages/FisioBibliotecaPage'));
const PacienteDetallePage = lazy(() => import('./pages/PacienteDetallePage'));
const ConfiguracionHorarioPage = lazy(() => import('./pages/ConfiguracionHorarioPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));

function FallbackCargaVista() {
  return (
    <div
      style={{
        maxWidth: '1140px',
        margin: '2.5rem auto',
        padding: '0 1.5rem',
        display: 'grid',
        gap: '1rem'
      }}
      aria-busy="true"
      aria-label="Cargando sección"
    >
      <div className="skeleton-block" style={{ height: '38px', width: '280px' }} />
      <div className="skeleton-block" style={{ height: '180px', width: '100%' }} />
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <Toaster position="top-center" reverseOrder={false} />
      <AppShell>
        <Suspense fallback={<FallbackCargaVista />}>
          <Routes>
            {/* Rutas Públicas */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/olvide-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Rutas Protegidas (Usuario autenticado) */}
            <Route element={<RutaProtegida />}>
              <Route path="/rutinas" element={<MisRutinasPage />} />
              <Route path="/reservar" element={<ReservarCitaPage />} />
              <Route path="/entrenar/:ejercicioId" element={<EjercicioEntrenamientoPage />} />
              <Route path="/mi-cuenta" element={<MiCuentaPage />} />
            </Route>

            {/* Rutas Protegidas Fisioterapeuta */}
            <Route element={<RutaProtegidaFisio />}>
              <Route path="/fisio/dashboard" element={<FisioDashboardPage />} />
              <Route path="/fisio/asignar/:pacienteId" element={<AsignarRutinaPage />} />
              <Route path="/fisio/biblioteca" element={<FisioBibliotecaPage />} />
              <Route path="/fisio/horario" element={<ConfiguracionHorarioPage />} />
              <Route path="/fisio/paciente/:id" element={<PacienteDetallePage />} />
            </Route>

            {/* Rutas Protegidas Administrador */}
            <Route element={<RutaProtegidaAdmin />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            </Route>
          </Routes>
        </Suspense>
      </AppShell>
    </div>
  );
}

export default App;
