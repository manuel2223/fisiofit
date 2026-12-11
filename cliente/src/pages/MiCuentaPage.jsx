import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarPlus, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import toast from 'react-hot-toast';

const ETIQUETAS_ESTADO_CITA = {
  confirmada: 'Confirmada',
  completada: 'Completada',
  pendiente: 'Pendiente',
  cancelada: 'Cancelada',
  no_asistio: 'No asistió'
};

function MiCuentaPage() {
  const { rol, logout, actualizarUsuarioContexto } = useAuth();
  const navigate = useNavigate();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [emailOriginal, setEmailOriginal] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');

  const [citas, setCitas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [erroresCampos, setErroresCampos] = useState({});

  const esPaciente = rol === 'paciente';
  const requiereClaveActual =
    email.trim().toLowerCase() !== emailOriginal.toLowerCase() || Boolean(password);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const peticiones = [api.get('/auth/me')];
        if (esPaciente) {
          peticiones.push(api.get('/citas/mis-citas'));
        }

        const [resUsuario, resCitas] = await Promise.all(peticiones);

        setNombre(resUsuario.data.nombre);
        setEmail(resUsuario.data.email);
        setEmailOriginal(resUsuario.data.email);
        if (resCitas) {
          setCitas(resCitas.data || []);
        }
      } catch (err) {
        console.error(err);
        toast.error('Error al cargar los datos de tu cuenta.');
      } finally {
        setCargando(false);
      }
    };
    cargarDatos();
  }, [esPaciente]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setErroresCampos({});

    const nuevosErrores = {};
    let hayError = false;

    if (!nombre.trim()) {
      nuevosErrores.nombre = true;
      hayError = true;
    }
    if (!email.trim()) {
      nuevosErrores.email = true;
      hayError = true;
    }

    if (password) {
      if (password !== password2) {
        nuevosErrores.password = true;
        nuevosErrores.password2 = true;
        toast.error('Las nuevas contraseñas no coinciden.');
        hayError = true;
      } else if (password.length < 8) {
        nuevosErrores.password = true;
        toast.error('La nueva contraseña debe tener al menos 8 caracteres.');
        hayError = true;
      }
    }

    if (requiereClaveActual && !currentPassword) {
      nuevosErrores.currentPassword = true;
      toast.error('Introduce tu contraseña actual para confirmar el cambio.');
      hayError = true;
    }

    if (hayError) {
      setErroresCampos(nuevosErrores);
      return;
    }

    const toastId = toast.loading('Actualizando perfil...');

    try {
      const datosActualizados = { nombre: nombre.trim(), email: email.trim() };
      if (requiereClaveActual) {
        datosActualizados.currentPassword = currentPassword;
      }
      if (password) {
        datosActualizados.password = password;
      }

      const res = await api.put('/auth/me', datosActualizados);
      setEmailOriginal(res.data.usuario.email);
      actualizarUsuarioContexto(res.data.usuario);

      toast.success('Perfil actualizado correctamente.', { id: toastId });
      setCurrentPassword('');
      setPassword('');
      setPassword2('');
    } catch (err) {
      const msg = err.response?.data?.msg || 'Error al actualizar el perfil.';
      if (msg.toLowerCase().includes('actual')) {
        setErroresCampos({ currentPassword: true });
      }
      toast.error(msg, { id: toastId });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const confirmarCancelacion = async (citaId) => {
    const toastId = toast.loading('Cancelando cita...');
    try {
      await api.delete(`/citas/${citaId}`);
      setCitas((citasActuales) =>
        citasActuales.map((c) => (c.id === citaId ? { ...c, estado: 'cancelada' } : c))
      );
      toast.success('Cita cancelada correctamente.', { id: toastId });
    } catch (err) {
      const msg = err.response?.data?.msg || 'No se pudo cancelar la cita.';
      toast.error(msg, { id: toastId });
    }
  };

  const handleCancelarCita = (citaId) => {
    toast(
      (t) => (
        <div className="toast-confirmacion">
          <p>¿Confirmas la cancelación de esta cita?</p>
          <div className="toast-botones">
            <button
              onClick={() => {
                toast.dismiss(t.id);
                confirmarCancelacion(citaId);
              }}
              className="btn-toast-confirmar"
            >
              Sí, cancelar
            </button>
            <button onClick={() => toast.dismiss(t.id)} className="btn-toast-cancelar">
              Mantener
            </button>
          </div>
        </div>
      ),
      { duration: 5000, style: { border: '1px solid #B91C1C', padding: '14px' } }
    );
  };

  return (
    <div className="page-shell">
      <header className="page-header">
        <div>
          <h1>{esPaciente ? 'Mi cuenta y citas' : 'Mi perfil profesional'}</h1>
          <p className="page-subtitle">
            {esPaciente
              ? 'Gestiona tus datos de acceso, seguridad de cuenta e historial de consultas presenciales.'
              : 'Actualiza tus credenciales de acceso y correo corporativo.'}
          </p>
        </div>
        {esPaciente && (
          <Link to="/reservar" className="boton-primario">
            <CalendarPlus size={17} /> Nueva cita
          </Link>
        )}
      </header>

      {cargando ? (
        <div className={`account-layout ${!esPaciente ? 'single-col' : ''}`} aria-busy="true">
          <div className="skeleton-block" style={{ height: '360px' }} />
          {esPaciente && <div className="skeleton-block" style={{ height: '360px' }} />}
        </div>
      ) : (
        <div className={`account-layout ${!esPaciente ? 'single-col' : ''}`}>
          {/* PANEL 1: PERFIL Y SEGURIDAD */}
          <section className="panel-clinico">
            <div className="panel-clinico-head">
              <h2>Datos personales y seguridad</h2>
            </div>

            <div className="panel-clinico-body">
              <form onSubmit={handleUpdate} noValidate>
                <div className="form-grupo">
                  <label htmlFor="nombre">Nombre completo</label>
                  <input
                    type="text"
                    id="nombre"
                    value={nombre}
                    className={erroresCampos.nombre ? 'input-error' : ''}
                    onChange={(e) => {
                      setNombre(e.target.value);
                      if (erroresCampos.nombre) {
                        setErroresCampos({ ...erroresCampos, nombre: false });
                      }
                    }}
                  />
                </div>

                <div className="form-grupo">
                  <label htmlFor="email">Correo electrónico</label>
                  <input
                    type="email"
                    id="email"
                    value={email}
                    className={erroresCampos.email ? 'input-error' : ''}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (erroresCampos.email) {
                        setErroresCampos({ ...erroresCampos, email: false });
                      }
                    }}
                  />
                </div>

                <hr className="section-divider" />

                <p
                  style={{
                    fontSize: '0.86rem',
                    fontWeight: 600,
                    marginBottom: '0.85rem',
                    color: 'var(--color-texto)'
                  }}
                >
                  Cambiar contraseña{' '}
                  <span style={{ fontWeight: 400, color: 'var(--color-texto-secundario)' }}>
                    (opcional)
                  </span>
                </p>

                <div className="form-row-2">
                  <div className="form-grupo">
                    <label htmlFor="password">Nueva clave (mín. 8)</label>
                    <input
                      type="password"
                      id="password"
                      autoComplete="new-password"
                      value={password}
                      className={erroresCampos.password ? 'input-error' : ''}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (erroresCampos.password) {
                          setErroresCampos({ ...erroresCampos, password: false, password2: false });
                        }
                      }}
                    />
                  </div>

                  <div className="form-grupo">
                    <label htmlFor="password2">Repetir nueva clave</label>
                    <input
                      type="password"
                      id="password2"
                      autoComplete="new-password"
                      value={password2}
                      className={erroresCampos.password2 ? 'input-error' : ''}
                      onChange={(e) => {
                        setPassword2(e.target.value);
                        if (erroresCampos.password2) {
                          setErroresCampos({ ...erroresCampos, password2: false });
                        }
                      }}
                    />
                  </div>
                </div>

                {requiereClaveActual && (
                  <div className="security-confirm-box">
                    <div className="form-label-row">
                      <label htmlFor="currentPassword">Confirma tu contraseña actual</label>
                      <Link to="/olvide-password" className="form-inline-link">
                        ¿No la recuerdas? Restablécela
                      </Link>
                    </div>
                    <div className="form-grupo" style={{ marginBottom: 0 }}>
                      <input
                        type="password"
                        id="currentPassword"
                        autoComplete="current-password"
                        value={currentPassword}
                        placeholder="Necesaria para cambiar email o clave"
                        className={erroresCampos.currentPassword ? 'input-error' : ''}
                        onChange={(e) => {
                          setCurrentPassword(e.target.value);
                          if (erroresCampos.currentPassword) {
                            setErroresCampos({ ...erroresCampos, currentPassword: false });
                          }
                        }}
                      />
                    </div>
                  </div>
                )}

                <button type="submit" className="boton-primario btn-block">
                  Guardar cambios
                </button>
              </form>

              <hr className="section-divider" />

              <button
                type="button"
                onClick={handleLogout}
                className="boton-peligro-outline btn-block"
              >
                <LogOut size={16} /> Cerrar sesión en este dispositivo
              </button>
            </div>
          </section>

          {/* PANEL 2: LIBRO DE CITAS DEL PACIENTE */}
          {esPaciente && (
            <section className="panel-clinico">
              <div className="panel-clinico-head">
                <h2>Mis citas en clínica</h2>
                <span className="teal-pill tabular-nums">{citas.length} registradas</span>
              </div>

              {citas.length === 0 ? (
                <div className="panel-clinico-body" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
                  <p style={{ color: 'var(--color-texto-secundario)', marginBottom: '1rem', fontSize: '0.9rem' }}>
                    Todavía no tienes citas presenciales programadas.
                  </p>
                  <button
                    type="button"
                    className="boton-secundario"
                    onClick={() => navigate('/reservar')}
                  >
                    Ver horarios disponibles
                  </button>
                </div>
              ) : (
                <ul className="appointments-list">
                  {citas.map((cita) => {
                    const puedeCancelar =
                      cita.estado !== 'cancelada' &&
                      cita.estado !== 'completada' &&
                      cita.estado !== 'no_asistio';

                    return (
                      <li key={cita.id} className="appointment-row">
                        <div className="appointment-primary">
                          <span className="appointment-date">
                            {new Date(cita.fechaHoraInicio).toLocaleDateString('es-ES', {
                              weekday: 'long',
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric'
                            })}
                          </span>
                          <span className="appointment-meta tabular-nums">
                            <strong>
                              {new Date(cita.fechaHoraInicio).toLocaleTimeString('es-ES', {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}{' '}
                              h
                            </strong>{' '}
                            &middot; {cita.tipo || 'Consulta'} &middot;{' '}
                            {cita.fisioterapeuta ? cita.fisioterapeuta.nombre : 'Fisioterapeuta'}
                          </span>
                        </div>

                        <div className="appointment-actions">
                          <span className={`status-pill ${cita.estado}`}>
                            {ETIQUETAS_ESTADO_CITA[cita.estado] || cita.estado}
                          </span>

                          {puedeCancelar && (
                            <button
                              type="button"
                              onClick={() => handleCancelarCita(cita.id)}
                              className="boton-peligro-outline"
                            >
                              Cancelar
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default MiCuentaPage;
