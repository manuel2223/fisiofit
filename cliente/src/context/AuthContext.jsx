import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import api, { setAccessToken, registerSessionExpiredHandler } from '../api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [rol, setRol] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [cargando, setCargando] = useState(true);

  const limpiarEstadoSesion = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setRol(null);
    setUsuario(null);
    setIsLoggedIn(false);
    // Limpieza defensiva de restos antiguos si existían de la versión anterior
    localStorage.removeItem('token');
    localStorage.removeItem('rol');
  }, []);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      limpiarEstadoSesion();
    });

    // Al arrancar o recargar (F5), restauramos la sesión silenciosamente mediante la cookie HttpOnly
    const restaurarSesion = async () => {
      try {
        const res = await api.post('/auth/refresh');
        setAccessToken(res.data.token);
        setToken(res.data.token);
        setRol(res.data.rol);
        setUsuario(res.data.usuario || null);
        setIsLoggedIn(true);
      } catch {
        limpiarEstadoSesion();
      } finally {
        setCargando(false);
      }
    };

    restaurarSesion();
  }, [limpiarEstadoSesion]);

  const login = (newToken, newRol, userData = null) => {
    setAccessToken(newToken);
    setToken(newToken);
    setRol(newRol);
    setUsuario(userData);
    setIsLoggedIn(true);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Si la red falla al cerrar, limpiamos igualmente el estado local
    } finally {
      limpiarEstadoSesion();
    }
  };

  const actualizarUsuarioContexto = (nuevosDatos) => {
    setUsuario((prev) => (prev ? { ...prev, ...nuevosDatos } : nuevosDatos));
  };

  const value = {
    token,
    rol,
    usuario,
    isLoggedIn,
    cargando,
    login,
    logout,
    actualizarUsuarioContexto
  };

  if (cargando) {
    return null;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
