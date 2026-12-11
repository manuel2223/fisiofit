import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

function RegistroPage() {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [consentimientoRgpd, setConsentimientoRgpd] = useState(false);
  const [erroresCampos, setErroresCampos] = useState({});

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErroresCampos({});

    const nuevosErrores = {};
    let hayError = false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!nombre.trim() || nombre.trim().length < 2) {
      nuevosErrores.nombre = true;
      hayError = true;
    }

    if (!email.trim()) {
      nuevosErrores.email = true;
      hayError = true;
    } else if (!emailRegex.test(email)) {
      nuevosErrores.email = true;
      toast.error('El formato del email no es válido.');
      hayError = true;
    }

    if (!password) {
      nuevosErrores.password = true;
      hayError = true;
    }
    if (!password2) {
      nuevosErrores.password2 = true;
      hayError = true;
    }

    if (password && password !== password2) {
      nuevosErrores.password = true;
      nuevosErrores.password2 = true;
      toast.error('Las contraseñas no coinciden.');
      hayError = true;
    } else if (password && password.length < 8) {
      nuevosErrores.password = true;
      toast.error('Por seguridad, la contraseña debe tener al menos 8 caracteres.');
      hayError = true;
    }

    if (!consentimientoRgpd) {
      nuevosErrores.rgpd = true;
      toast.error('Debes aceptar el consentimiento de protección de datos sanitarios (RGPD).');
      hayError = true;
    }

    if (hayError) {
      setErroresCampos(nuevosErrores);
      return;
    }

    const toastId = toast.loading('Creando tu cuenta de paciente...');

    try {
      await api.post('/auth/registro', {
        nombre: nombre.trim(),
        email: email.trim(),
        password,
        consentimientoRgpd
      });

      toast.success('Cuenta creada. Ya puedes iniciar sesión.', { id: toastId });
      navigate('/login');
    } catch (errorApi) {
      const msg = errorApi.response?.data?.msg || 'Ocurrió un error al registrar la cuenta.';
      if (msg.toLowerCase().includes('email')) {
        setErroresCampos({ email: true });
      }
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="auth-shell">
      <form className="auth-card auth-card-wide" onSubmit={handleSubmit} noValidate>
        <header className="auth-header">
          <h1>Alta de paciente</h1>
          <p>
            Reserva cita con nuestros fisioterapeutas y recibe tus pautas domiciliarias. El personal
            colegiado es dado de alta por dirección clínica.
          </p>
        </header>

        <div className="form-grupo">
          <label htmlFor="nombre">Nombre y apellidos</label>
          <input
            type="text"
            id="nombre"
            autoComplete="name"
            placeholder="Ej: Laura Sánchez Martín"
            value={nombre}
            className={erroresCampos.nombre ? 'input-error' : ''}
            onChange={(e) => {
              setNombre(e.target.value);
              if (erroresCampos.nombre) setErroresCampos({ ...erroresCampos, nombre: false });
            }}
          />
        </div>

        <div className="form-grupo">
          <label htmlFor="email">Correo electrónico</label>
          <input
            type="email"
            id="email"
            autoComplete="email"
            placeholder="nombre@correo.com"
            value={email}
            className={erroresCampos.email ? 'input-error' : ''}
            onChange={(e) => {
              setEmail(e.target.value);
              if (erroresCampos.email) setErroresCampos({ ...erroresCampos, email: false });
            }}
          />
        </div>

        <div className="form-row-2">
          <div className="form-grupo">
            <label htmlFor="password">Contraseña (mín. 8)</label>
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
            <label htmlFor="password2">Confirmar contraseña</label>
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

        <div className={`rgpd-consent-box ${erroresCampos.rgpd ? 'error' : ''}`}>
          <label className="rgpd-consent-label">
            <input
              type="checkbox"
              checked={consentimientoRgpd}
              onChange={(e) => {
                setConsentimientoRgpd(e.target.checked);
                if (erroresCampos.rgpd) setErroresCampos({ ...erroresCampos, rgpd: false });
              }}
            />
            <span>
              Consiento expresamente el tratamiento de mis datos clínicos de rehabilitación (Art. 9
              RGPD y LOPDGDD) por el equipo sanitario de la clínica. La visión artificial 3D se
              ejecuta localmente en mi navegador sin enviar imágenes al servidor.
            </span>
          </label>
        </div>

        <button type="submit" className="boton-primario btn-block">
          Crear cuenta de paciente
        </button>

        <p className="auth-footer-note">
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión aquí</Link>
        </p>
      </form>
    </div>
  );
}

export default RegistroPage;
