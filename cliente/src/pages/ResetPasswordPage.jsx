import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [guardando, setGuardando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) {
      toast.error('Enlace incompleto: falta el token de recuperación.');
      return;
    }
    if (password.length < 8) {
      toast.error('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== password2) {
      toast.error('Las contraseñas no coinciden.');
      return;
    }

    setGuardando(true);
    const toastId = toast.loading('Guardando nueva contraseña...');
    try {
      const res = await api.post('/auth/reset-password', { token, password });
      toast.success(res.data.msg, { id: toastId });
      navigate('/login');
    } catch (error) {
      const msg = error.response?.data?.msg || 'El enlace ha caducado o no es válido.';
      toast.error(msg, { id: toastId });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <header className="auth-header">
          <h1>Definir nueva contraseña</h1>
          <p>Elige una clave segura de al menos 8 caracteres para restablecer tu acceso.</p>
        </header>

        {!token ? (
          <div>
            <p
              style={{
                color: 'var(--color-peligro)',
                fontSize: '0.9rem',
                marginBottom: '1.2rem'
              }}
            >
              El enlace no contiene un token de seguridad válido o está incompleto.
            </p>
            <Link to="/olvide-password" className="boton-secundario btn-block">
              Solicitar nuevo enlace
            </Link>
          </div>
        ) : (
          <>
            <div className="form-grupo">
              <label htmlFor="nueva-pass">Nueva contraseña (mín. 8 caracteres)</label>
              <input
                type="password"
                id="nueva-pass"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="form-grupo">
              <label htmlFor="nueva-pass-2">Confirmar nueva contraseña</label>
              <input
                type="password"
                id="nueva-pass-2"
                autoComplete="new-password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
              />
            </div>

            <button type="submit" className="boton-primario btn-block" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Actualizar contraseña'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export default ResetPasswordPage;
