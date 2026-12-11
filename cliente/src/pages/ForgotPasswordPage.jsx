import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';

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
    <div className="auth-shell">
      <div className="auth-card">
        <header className="auth-header">
          <h1>Recuperar contraseña</h1>
          <p>
            Te enviaremos un enlace temporal cifrado para restablecer tu clave sin necesitar la
            anterior.
          </p>
        </header>

        {enviado ? (
          <div>
            <div
              className="security-confirm-box"
              style={{ display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}
            >
              <CheckCircle2
                size={20}
                color="var(--color-principal)"
                style={{ flexShrink: 0, marginTop: '2px' }}
              />
              <span style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
                Si <strong>{email}</strong> pertenece a una cuenta activa, recibirás un enlace
                válido durante <strong>30 minutos</strong> en tu bandeja de entrada.
              </span>
            </div>
            <Link to="/login" className="boton-primario btn-block">
              Volver a iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grupo">
              <label htmlFor="email-recuperacion">Correo electrónico de tu cuenta</label>
              <input
                type="email"
                id="email-recuperacion"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@correo.com"
              />
            </div>

            <button type="submit" className="boton-primario btn-block" disabled={cargando}>
              {cargando ? 'Enviando enlace...' : 'Enviar enlace de recuperación'}
            </button>

            <p className="auth-footer-note">
              <Link to="/login">Volver al inicio de sesión</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
