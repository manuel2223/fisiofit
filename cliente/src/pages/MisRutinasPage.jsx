import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import TarjetaRutina from '../components/TarjetaRutina';
import api from '../api';

function MisRutinasPage() {
  const [rutinas, setRutinas] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const obtenerRutinas = async () => {
      try {
        const respuesta = await api.get('/rutinas');
        setRutinas(respuesta.data || []);
      } catch (error) {
        console.error('Error al cargar rutinas', error);
      } finally {
        setCargando(false);
      }
    };

    obtenerRutinas();
  }, []);

  return (
    <div className="page-shell-narrow">
      <header className="page-header">
        <div>
          <h1>Mis pautas de rehabilitación</h1>
          <p className="page-subtitle">
            Revisa la técnica en vídeo HD y pulsa en entrenar con IA 3D para que la cámara supervise
            tus ángulos y repeticiones en tiempo real.
          </p>
        </div>
        <Link to="/reservar" className="boton-secundario">
          <CalendarPlus size={17} /> Pedir cita de revisión
        </Link>
      </header>

      {cargando ? (
        <div className="routines-stack" aria-busy="true">
          <div className="skeleton-block" style={{ height: '190px' }} />
          <div className="skeleton-block" style={{ height: '190px' }} />
        </div>
      ) : rutinas.length > 0 ? (
        <div className="routines-stack">
          {rutinas.map((rutina) => (
            <TarjetaRutina key={rutina.id} rutina={rutina} />
          ))}
        </div>
      ) : (
        <div className="empty-state-box">
          <h3>Aún no tienes ninguna rutina pautada</h3>
          <p>
            Tras tu valoración presencial, tu fisioterapeuta asignará aquí tu programa personalizado
            de ejercicios con supervisión biomecánica 3D.
          </p>
          <Link to="/reservar" className="boton-primario">
            Reservar cita de valoración
          </Link>
        </div>
      )}
    </div>
  );
}

export default MisRutinasPage;
