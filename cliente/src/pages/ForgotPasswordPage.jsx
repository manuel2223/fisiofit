import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import './LoginPage.css';

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Introduce el email de tu cuenta.');
      return;
    }

    setCargando(true);
    const toastId = toast.loading('Solicitando enlace de recuperación...');
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      toast.success(res.data.msg, { id: toastId });
      setEnviado(true);
    } catch (error) {
      const msg = error.response?.data?.msg || 'No se pudo procesar la solicitud.';
      toast.error(msg, { id: toastId });
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-form tarjeta">
        <h2>Recuperar Contraseña</h2>

        {enviado ? (
          <div style={{ textAlign: 'center' }}>
            <p style={{ color: 'var(--color-texto-secundario)', marginBottom: '1.5rem' }}>
              Si <strong>{email}</strong> corresponde a una cuenta activa, te hemos enviado un correo con un enlace válido durante <strong>30 minutos</strong> para crear una nueva contraseña.
            </p>
            <Link to="/login" className="boton-primario" style={{ width: '100%' }}>
              Volver a Iniciar Sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <p style={{ color: 'var(--color-texto-secundario)', fontSize: '0.93rem', marginBottom: '1.25rem' }}>
              Introduce tu correo electrónico y te enviaremos un enlace seguro para elegir una nueva contraseña sin necesitar la anterior.
            </p>

            <div className="form-grupo">
              <label htmlFor="email-recuperacion">Email de tu cuenta</label>
              <input
                type="email"
                id="email-recuperacion"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tuemail@ejemplo.com"
              />
            </div>

            <button type="submit" className="boton-primario" disabled={cargando}>
              {cargando ? 'Enviando...' : 'Enviar enlace de recuperación'}
            </button>

            <p className="link-registro">
              <Link to="/login">Volver al inicio de sesión</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
