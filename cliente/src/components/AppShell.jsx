import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  BookOpen,
  CalendarClock,
  User,
  Stethoscope,
  Users,
  CalendarOff,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Activity
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import logoFisioFit from '../assets/logofisiofit.png';

function obtenerIniciales(nombre) {
  if (!nombre || typeof nombre !== 'string') return 'FF';
  const limpio = nombre
    .replace(/^(dr\.|dra\.|fisio\.?)\s+/i, '')
    .trim();
  const partes = limpio.split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'FF';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

function AppShell({ children }) {
  const { isLoggedIn, rol, usuario, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [alertasFisio, setAlertasFisio] = useState(0);

  const esConsolaClinica = isLoggedIn && (rol === 'fisioterapeuta' || rol === 'admin');
  const esEntrenamientoInmersivo = location.pathname.startsWith('/entrenar/');

  // En fisioterapeuta consultamos silenciosamente alertas EVA >= 7 para el indicador lateral
  useEffect(() => {
    let cancelado = false;
    if (isLoggedIn && rol === 'fisioterapeuta') {
      api
        .get('/fisio/stats')
        .then((res) => {
          if (!cancelado) {
            setAlertasFisio(res.data?.alertasPendientes ?? 0);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelado = true;
    };
  }, [isLoggedIn, rol, location.pathname]);

  const cerrarMenuMovil = () => {
    setMenuMovilAbierto(false);
  };

  const handleLogout = async () => {
    cerrarMenuMovil();
    await logout();
    toast.success('Sesión cerrada correctamente.');
    navigate('/login');
  };

  const nombreVisible =
    usuario?.nombre ||
    (rol === 'fisioterapeuta'
      ? 'Fisioterapeuta'
      : rol === 'admin'
        ? 'Administración'
        : 'Mi Perfil');

  const iniciales = obtenerIniciales(nombreVisible);

  // =========================================================================
  // MODO 2: SIDEBAR CLÍNICA LATERAL (FISIOTERAPEUTA Y ADMINISTRADOR)
  // =========================================================================
  if (esConsolaClinica) {
    const searchTab = new URLSearchParams(location.search).get('tab') || 'equipo';
    const rutaBaseClinica = rol === 'admin' ? '/admin/dashboard' : '/fisio/dashboard';

    const subtituloCredencial =
      rol === 'fisioterapeuta'
        ? usuario?.numColegiado
          ? `Col. ${usuario.numColegiado} · Fisio`
          : 'Fisioterapeuta Colegiado'
        : 'Dirección y Gobierno RGPD';

    return (
      <div className="clinical-shell">
        {/* Barra superior compacta solo en móvil/tablet (<960px) */}
        <div className="clinical-mobile-bar">
          <Link to={rutaBaseClinica} className="shell-brand" onClick={cerrarMenuMovil}>
            <img src={logoFisioFit} alt="FisioFit" className="shell-brand-img" />
            <span className="shell-brand-badge">{rol === 'admin' ? 'Gobierno' : 'Clínica'}</span>
          </Link>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={menuMovilAbierto ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMenuMovilAbierto((prev) => !prev)}
          >
            {menuMovilAbierto ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div
          className={`clinical-backdrop ${menuMovilAbierto ? 'visible' : ''}`}
          onClick={cerrarMenuMovil}
          aria-hidden="true"
        />

        <aside className={`clinical-sidebar ${menuMovilAbierto ? 'abierta' : ''}`}>
          <div className="clinical-brand-row">
            <Link to={rutaBaseClinica} className="shell-brand" onClick={cerrarMenuMovil}>
              <img src={logoFisioFit} alt="FisioFit" className="shell-brand-img" />
            </Link>
            <span className="shell-brand-badge">{rol === 'admin' ? 'Gobierno' : 'Clínica'}</span>
          </div>

          <nav aria-label="Navegación clínica">
            {rol === 'fisioterapeuta' ? (
              <>
                <div className="clinical-nav-section-title">Asistencia y Pautas</div>
                <ul className="clinical-nav-list">
                  <li>
                    <NavLink
                      to="/fisio/dashboard"
                      onClick={cerrarMenuMovil}
                      className={() =>
                        `clinical-nav-link ${
                          location.pathname.startsWith('/fisio/dashboard') ||
                          location.pathname.startsWith('/fisio/paciente/') ||
                          location.pathname.startsWith('/fisio/asignar/')
                            ? 'active'
                            : ''
                        }`
                      }
                    >
                      <span className="clinical-nav-link-left">
                        <LayoutGrid size={17} />
                        <span>Panel Clínico</span>
                      </span>
                      {alertasFisio > 0 && (
                        <span className="sidebar-alert-badge tabular-nums">{alertasFisio}</span>
                      )}
                    </NavLink>
                  </li>
                  <li>
                    <NavLink
                      to="/fisio/biblioteca"
                      onClick={cerrarMenuMovil}
                      className={({ isActive }) =>
                        `clinical-nav-link ${isActive ? 'active' : ''}`
                      }
                    >
                      <span className="clinical-nav-link-left">
                        <BookOpen size={17} />
                        <span>Biblioteca y Reglas 3D</span>
                      </span>
                      <span className="sidebar-mint-dot" title="Motor Biomecánico 3D" />
                    </NavLink>
                  </li>
                  <li>
                    <NavLink
                      to="/fisio/horario"
                      onClick={cerrarMenuMovil}
                      className={({ isActive }) =>
                        `clinical-nav-link ${isActive ? 'active' : ''}`
                      }
                    >
                      <span className="clinical-nav-link-left">
                        <CalendarClock size={17} />
                        <span>Horario y Ausencias</span>
                      </span>
                    </NavLink>
                  </li>
                </ul>

                <div className="clinical-nav-section-title" style={{ marginTop: '1.1rem' }}>
                  Preferencias
                </div>
                <ul className="clinical-nav-list">
                  <li>
                    <NavLink
                      to="/mi-cuenta"
                      onClick={cerrarMenuMovil}
                      className={({ isActive }) =>
                        `clinical-nav-link ${isActive ? 'active' : ''}`
                      }
                    >
                      <span className="clinical-nav-link-left">
                        <User size={17} />
                        <span>Mi Cuenta Profesional</span>
                      </span>
                    </NavLink>
                  </li>
                </ul>
              </>
            ) : (
              <>
                <div className="clinical-nav-section-title">Gobierno Clínico</div>
                <ul className="clinical-nav-list">
                  <li>
                    <Link
                      to="/admin/dashboard?tab=equipo"
                      onClick={cerrarMenuMovil}
                      className={`clinical-nav-link ${
                        location.pathname === '/admin/dashboard' && searchTab === 'equipo'
                          ? 'active'
                          : ''
                      }`}
                    >
                      <span className="clinical-nav-link-left">
                        <Stethoscope size={17} />
                        <span>Equipo Fisioterapeutas</span>
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/admin/dashboard?tab=pacientes"
                      onClick={cerrarMenuMovil}
                      className={`clinical-nav-link ${
                        location.pathname === '/admin/dashboard' && searchTab === 'pacientes'
                          ? 'active'
                          : ''
                      }`}
                    >
                      <span className="clinical-nav-link-left">
                        <Users size={17} />
                        <span>Cartera de Pacientes</span>
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/admin/dashboard?tab=catalogo"
                      onClick={cerrarMenuMovil}
                      className={`clinical-nav-link ${
                        location.pathname === '/admin/dashboard' && searchTab === 'catalogo'
                          ? 'active'
                          : ''
                      }`}
                    >
                      <span className="clinical-nav-link-left">
                        <BookOpen size={17} />
                        <span>Catálogo Oficial MP4</span>
                      </span>
                      <span className="sidebar-mint-dot" />
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/admin/dashboard?tab=festivos"
                      onClick={cerrarMenuMovil}
                      className={`clinical-nav-link ${
                        location.pathname === '/admin/dashboard' && searchTab === 'festivos'
                          ? 'active'
                          : ''
                      }`}
                    >
                      <span className="clinical-nav-link-left">
                        <CalendarOff size={17} />
                        <span>Festivos Clínica</span>
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/admin/dashboard?tab=auditoria"
                      onClick={cerrarMenuMovil}
                      className={`clinical-nav-link ${
                        location.pathname === '/admin/dashboard' && searchTab === 'auditoria'
                          ? 'active'
                          : ''
                      }`}
                    >
                      <span className="clinical-nav-link-left">
                        <ShieldCheck size={17} />
                        <span>Auditoría RGPD</span>
                      </span>
                    </Link>
                  </li>
                </ul>

                <div className="clinical-nav-section-title" style={{ marginTop: '1.1rem' }}>
                  Cuenta
                </div>
                <ul className="clinical-nav-list">
                  <li>
                    <NavLink
                      to="/mi-cuenta"
                      onClick={cerrarMenuMovil}
                      className={({ isActive }) =>
                        `clinical-nav-link ${isActive ? 'active' : ''}`
                      }
                    >
                      <span className="clinical-nav-link-left">
                        <User size={17} />
                        <span>Mi Cuenta</span>
                      </span>
                    </NavLink>
                  </li>
                </ul>
              </>
            )}
          </nav>

          <div className="clinical-sidebar-footer">
            <Link
              to="/mi-cuenta"
              onClick={cerrarMenuMovil}
              className="clinical-user-card"
              title="Editar perfil y seguridad"
            >
              <div className="shell-avatar">{iniciales}</div>
              <div className="clinical-user-meta">
                <div className="clinical-user-name">{nombreVisible}</div>
                <div className="clinical-user-sub">{subtituloCredencial}</div>
              </div>
            </Link>

            <button
              type="button"
              className="shell-logout-btn"
              onClick={handleLogout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut size={17} />
            </button>
          </div>
        </aside>

        <main className="clinical-workspace">{children}</main>
      </div>
    );
  }

  // =========================================================================
  // MODO 1: TOPBAR HORIZONTAL REFINADA (WEB PÚBLICA Y ROL PACIENTE)
  // =========================================================================
  return (
    <div className="public-shell">
      <header className="topbar-header">
        <div className="topbar-inner">
          <div className="topbar-left">
            <Link to="/" className="shell-brand">
              <img src={logoFisioFit} alt="FisioFit" className="shell-brand-img" />
              <span className="shell-brand-badge">IA 3D</span>
            </Link>

            <nav aria-label="Navegación principal">
              <ul className="topbar-nav">
                <li>
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) => `topbar-link ${isActive ? 'active' : ''}`}
                  >
                    Inicio
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/reservar"
                    className={({ isActive }) => `topbar-link ${isActive ? 'active' : ''}`}
                  >
                    Reservar Cita
                  </NavLink>
                </li>
                {isLoggedIn && rol === 'paciente' && (
                  <li>
                    <NavLink
                      to="/rutinas"
                      className={() =>
                        `topbar-link ${
                          location.pathname.startsWith('/rutinas') ||
                          location.pathname.startsWith('/entrenar/')
                            ? 'active'
                            : ''
                        }`
                      }
                    >
                      <Activity size={15} />
                      Mis Rutinas 3D
                    </NavLink>
                  </li>
                )}
              </ul>
            </nav>
          </div>

          <div className="topbar-right">
            {isLoggedIn ? (
              <div className="topbar-user-group">
                <NavLink
                  to="/mi-cuenta"
                  className={({ isActive }) =>
                    `topbar-user-pill ${isActive ? 'active' : ''}`
                  }
                >
                  <span className="shell-avatar">{iniciales}</span>
                  <span className="topbar-user-meta">
                    <span className="topbar-user-name">{nombreVisible}</span>
                    <span className="topbar-user-role">Paciente</span>
                  </span>
                </NavLink>
                <button
                  type="button"
                  className="shell-logout-btn"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                >
                  <LogOut size={17} />
                </button>
              </div>
            ) : (
              <>
                <Link to="/login" className="topbar-login-link">
                  Iniciar Sesión
                </Link>
                <Link to="/registro" className="boton-primario topbar-cta">
                  Crear Cuenta
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="public-main">{children}</main>

      {!esEntrenamientoInmersivo && (
        <footer className="public-footer">
          <div className="public-footer-inner">
            <span>
              &copy; {new Date().getFullYear()} FisioFit &middot; Clínica de Fisioterapia y
              Telerehabilitación Biomecánica 3D
            </span>
            <div className="public-footer-links">
              <Link to="/reservar">Cita Presencial</Link>
              {!isLoggedIn && <Link to="/login">Acceso Clínico</Link>}
              <span>Datos de salud protegidos (RGPD Art. 9)</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

export default AppShell;
