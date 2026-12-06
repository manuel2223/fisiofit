import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import toast from 'react-hot-toast';
import './LoginPage.css';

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
        toast.error('Por favor, rellena los campos correctamente.');
      }
      return;
    }

    const toastId = toast.loading('Iniciando sesión...');

    try {
      const respuesta = await api.post('/auth/login', { email, password });
      const { token, rol, usuario } = respuesta.data;

      login(token, rol, usuario);
      toast.success(`¡Hola de nuevo${usuario?.nombre ? `, ${usuario.nombre.split(' ')[0]}` : ''}!`, {
        id: toastId
      });

      if (rol === 'fisioterapeuta') {
        navigate('/fisio/dashboard');
      } else if (rol === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/');
      }
    } catch (errorApi) {
      const msg = errorApi.response?.data?.msg || 'Error al iniciar sesión.';
      setErroresCampos({ email: true, password: true });
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="login-container">
      <form className="login-form tarjeta" onSubmit={handleSubmit} noValidate>
        <h2>Iniciar Sesión</h2>

        <div className="form-grupo">
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            autoComplete="email"
            value={email}
            className={erroresCampos.email ? 'input-error' : ''}
            onChange={(e) => {
              setEmail(e.target.value);
              if (erroresCampos.email) setErroresCampos({ ...erroresCampos, email: false });
            }}
          />
        </div>

        <div className="form-grupo">
          <div className="label-row-password">
            <label htmlFor="password">Contraseña</label>
            <Link to="/olvide-password" className="link-olvide">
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

        <button type="submit" className="boton-primario">
          Entrar
        </button>

        <p className="link-registro">
          ¿Eres paciente nuevo? <Link to="/registro">Crea tu cuenta aquí</Link>
        </p>
      </form>
    </div>
  );
}

export default LoginPage;
