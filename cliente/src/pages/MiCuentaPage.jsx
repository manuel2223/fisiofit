import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import toast from 'react-hot-toast';
import './MiCuentaPage.css';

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
  const requiereClaveActual = email.trim().toLowerCase() !== emailOriginal.toLowerCase() || Boolean(password);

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
          setCitas(resCitas.data);
        }
      } catch (err) {
        console.error(err);
        toast.error('Error al cargar los datos de tu cuenta.');
      }
      setCargando(false);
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
      setCitas((citasActuales) => citasActuales.filter((cita) => cita.id !== citaId));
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
          <p>¿Seguro que quieres cancelar esta cita?</p>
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
              No
            </button>
          </div>
        </div>
      ),
      { duration: 5000, style: { border: '1px solid #B91C1C', padding: '16px' } }
    );
  };

  if (cargando) {
    return (
      <div className="mi-cuenta-container">
        <h2>Cargando...</h2>
      </div>
    );
  }

  return (
    <div className={`mi-cuenta-container ${!esPaciente ? 'mi-cuenta-unica' : ''}`}>
      <div className="mi-cuenta-tarjeta tarjeta">
        <h2>Editar Mis Datos</h2>

        <form onSubmit={handleUpdate} noValidate>
          <div className="form-grupo">
            <label htmlFor="nombre">Nombre</label>
            <input
              type="text"
              id="nombre"
              value={nombre}
              className={erroresCampos.nombre ? 'input-error' : ''}
              onChange={(e) => {
                setNombre(e.target.value);
                if (erroresCampos.nombre) setErroresCampos({ ...erroresCampos, nombre: false });
              }}
            />
          </div>

          <div className="form-grupo">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              className={erroresCampos.email ? 'input-error' : ''}
              onChange={(e) => {
                setEmail(e.target.value);
                if (erroresCampos.email) setErroresCampos({ ...erroresCampos, email: false });
              }}
            />
          </div>

          <hr className="divisor-cuenta" />
          <p className="nota-cambio-pass">
            Cambiar contraseña <small>(déjalo en blanco si no quieres cambiarla)</small>
          </p>

          <div className="form-grupo">
            <label htmlFor="password">Nueva Contraseña (mín. 8 caracteres)</label>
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
            <label htmlFor="password2">Confirmar Nueva Contraseña</label>
            <input
              type="password"
              id="password2"
              autoComplete="new-password"
              value={password2}
              className={erroresCampos.password2 ? 'input-error' : ''}
              onChange={(e) => {
                setPassword2(e.target.value);
                if (erroresCampos.password2) setErroresCampos({ ...erroresCampos, password2: false });
              }}
            />
          </div>

          {requiereClaveActual && (
            <div className="caja-confirmacion-clave">
              <div className="label-row-actual">
                <label htmlFor="currentPassword">Contraseña Actual (por seguridad)</label>
                <Link to="/olvide-password" className="link-no-recuerdo">
                  ¿No te acuerdas? Restablécela por email
                </Link>
              </div>
              <input
                type="password"
                id="currentPassword"
                autoComplete="current-password"
                value={currentPassword}
                placeholder="Introduce tu contraseña actual"
                className={erroresCampos.currentPassword ? 'input-error' : ''}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (erroresCampos.currentPassword) {
                    setErroresCampos({ ...erroresCampos, currentPassword: false });
                  }
                }}
              />
            </div>
          )}

          <button type="submit" className="boton-primario" style={{ width: '100%' }}>
            Guardar Cambios
          </button>
        </form>

        <button onClick={handleLogout} className="boton-logout">
          Cerrar Sesión
        </button>
      </div>

      {esPaciente && (
        <div className="mis-citas-tarjeta tarjeta">
          <h2>Mis Citas</h2>
          {citas.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-texto-secundario)' }}>
              <p>No tienes citas registradas.</p>
              <button
                className="boton-secundario"
                onClick={() => navigate('/reservar')}
                style={{ marginTop: '1rem' }}
              >
                Reservar una ahora
              </button>
            </div>
          ) : (
            <ul className="lista-citas">
              {citas.map((cita) => (
                <li key={cita.id} className="cita-item">
                  <span className="cita-fecha">
                    {new Date(cita.fechaHoraInicio).toLocaleDateString('es-ES', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </span>
                  <span className="cita-hora tabular-nums">
                    {new Date(cita.fechaHoraInicio).toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                  <span className="cita-fisio">
                    Con: {cita.fisioterapeuta ? cita.fisioterapeuta.nombre : 'Fisioterapeuta'}
                  </span>
                  <span className={`cita-estado ${cita.estado}`}>{cita.estado.replace('_', ' ')}</span>

                  {cita.estado !== 'cancelada' && cita.estado !== 'completada' && (
                    <button
                      onClick={() => handleCancelarCita(cita.id)}
                      className="boton-cancelar-cita"
                    >
                      Cancelar Cita
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default MiCuentaPage;
