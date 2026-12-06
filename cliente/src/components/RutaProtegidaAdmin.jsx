import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Navigate, Outlet } from 'react-router-dom';

function RutaProtegidaAdmin() {
  const { isLoggedIn, rol, cargando } = useAuth();

  if (cargando) {
    return <div>Cargando...</div>;
  }

  if (isLoggedIn && rol === 'admin') {
    return <Outlet />;
  }

  if (isLoggedIn && rol !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <Navigate to="/login" replace />;
}

export default RutaProtegidaAdmin;
