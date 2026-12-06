import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import logoFisioFit from '../assets/logofisiofit.png';

const styles = {
  navbar: {
    backgroundColor: 'var(--color-superficie)',
    borderBottom: '1px solid var(--color-borde)',
    padding: '0.9rem 5%',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '1rem'
  },
  logoImage: {
    height: '40px',
    width: 'auto',
    display: 'block'
  },
  navLinks: {
    display: 'flex',
    gap: '1.5rem',
    alignItems: 'center',
    flexWrap: 'wrap'
  },
  navLink: {
    color: 'var(--color-texto)',
    textDecoration: 'none',
    fontWeight: 500
  }
};

function Navbar() {
  const { isLoggedIn, rol } = useAuth();

  return (
    <nav style={styles.navbar}>
      <Link to="/">
        <img src={logoFisioFit} alt="Logo FisioFit" style={styles.logoImage} />
      </Link>

      <div style={styles.navLinks}>
        <Link to="/" style={styles.navLink}>Inicio</Link>

        {(!isLoggedIn || rol === 'paciente') && (
          <Link to="/reservar" style={styles.navLink}>Reservar Cita</Link>
        )}

        {isLoggedIn && rol === 'paciente' && (
          <Link to="/rutinas" style={styles.navLink}>Mis Rutinas</Link>
        )}

        {isLoggedIn && rol === 'fisioterapeuta' && (
          <Link to="/fisio/dashboard" style={styles.navLink}>Panel Clínico</Link>
        )}

        {isLoggedIn && rol === 'admin' && (
          <Link to="/admin/dashboard" style={styles.navLink}>Administración</Link>
        )}
      </div>

      <div style={styles.navLinks}>
        {isLoggedIn ? (
          <Link to="/mi-cuenta" style={styles.navLink}>Mi Cuenta</Link>
        ) : (
          <Link to="/login" style={styles.navLink}>Iniciar Sesión</Link>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
