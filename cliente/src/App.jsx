import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegistroPage from './pages/RegistroPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import RutaProtegida from './components/RutaProtegida';
import RutaProtegidaFisio from './components/RutaProtegidaFisio';
import RutaProtegidaAdmin from './components/RutaProtegidaAdmin';
import { Toaster } from 'react-hot-toast';

// Carga diferida (Code Splitting) para que la portada y el login no descarguen IA ni gráficas pesadas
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
    <div style={{ textAlign: 'center', padding: '4rem 1rem', color: 'var(--color-texto-secundario)' }}>
      Cargando módulo...
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <Toaster position="top-center" reverseOrder={false} />
      <Navbar />
      <main style={{ minHeight: '80vh' }}>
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
      </main>
      <Footer />
    </div>
  );
}

export default App;
