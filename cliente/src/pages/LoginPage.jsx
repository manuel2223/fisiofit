import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import toast from 'react-hot-toast';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erroresCampos, setErroresCampos] = useState({});

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErroresCampos({});

    const nuevosErrores = {};
    let hayError = false;
    let mensajeEspecificoMostrado = false;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email.trim()) {
      nuevosErrores.email = true;
      hayError = true;
    } else if (!emailRegex.test(email)) {
      nuevosErrores.email = true;
      hayError = true;
      toast.error('El formato del email no es válido.');
      mensajeEspecificoMostrado = true;
    }

    if (!password.trim()) {
      nuevosErrores.password = true;
      hayError = true;
    }

    if (hayError) {
      setErroresCampos(nuevosErrores);
      if (!mensajeEspecificoMostrado) {
        toast.error('Completa tu correo y contraseña para acceder.');
      }
      return;
    }

    const toastId = toast.loading('Verificando credenciales...');

    try {
      const respuesta = await api.post('/auth/login', { email, password });
      const { token, rol, usuario } = respuesta.data;

      login(token, rol, usuario);
      toast.success(
        `Bienvenido${usuario?.nombre ? `, ${usuario.nombre.split(' ')[0]}` : ''}`,
        { id: toastId }
      );

      if (rol === 'fisioterapeuta') {
        navigate('/fisio/dashboard');
      } else if (rol === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/rutinas');
      }
    } catch (errorApi) {
      const msg = errorApi.response?.data?.msg || 'Credenciales incorrectas.';
      setErroresCampos({ email: true, password: true });
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <header className="auth-header">
          <h1>Accede a tu espacio clínico</h1>
          <p>
            Consulta tus pautas biomecánicas 3D, gestiona tus citas o entra a tu consola
            profesional.
          </p>
        </header>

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

        <div className="form-grupo">
          <div className="form-label-row">
            <label htmlFor="password">Contraseña</label>
            <Link to="/olvide-password" className="form-inline-link">
              ¿Has olvidado tu contraseña?
            </Link>
          </div>
          <input
            type="password"
            id="password"
            autoComplete="current-password"
            value={password}
            className={erroresCampos.password ? 'input-error' : ''}
            onChange={(e) => {
              setPassword(e.target.value);
              if (erroresCampos.password) setErroresCampos({ ...erroresCampos, password: false });
            }}
          />
        </div>

        <button type="submit" className="boton-primario btn-block" style={{ marginTop: '0.4rem' }}>
          Iniciar sesión
        </button>

        <p className="auth-footer-note">
          ¿Eres paciente nuevo? <Link to="/registro">Crea tu cuenta de paciente</Link>
        </p>
      </form>
    </div>
  );
}

export default LoginPage;
