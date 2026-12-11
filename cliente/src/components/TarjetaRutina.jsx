import React from 'react';
import { Link } from 'react-router-dom';
import { Repeat, Activity, Clock, Camera } from 'lucide-react';
import ExerciseMedia from './ExerciseMedia';

function TarjetaRutina({ rutina }) {
  const listaEjercicios = rutina.ejercicios || rutina.Ejercicios || [];

  return (
    <article className="routine-sheet">
      <header className="routine-sheet-header">
        <div className="routine-sheet-title">
          <h3>{rutina.nombre}</h3>
          <span className="routine-sheet-author">
            Pautada por{' '}
            <strong>{rutina.fisioterapeutaCreador?.nombre || 'tu fisioterapeuta'}</strong>
          </span>
        </div>

        <span className="mint-pill">{rutina.frecuenciaSemanal || 'Pauta activa'}</span>
      </header>

      <div className="routine-ledger-list">
        {listaEjercicios.map((ejInstancia, index) => {
          const datos = {
            idParaIA: ejInstancia.id,
            nombre: ejInstancia.nombreEjercicio || 'Ejercicio',
            descripcion: ejInstancia.descripcion || '',
            videoUrl: ejInstancia.videoUrl,
            series: ejInstancia.series,
            reps: ejInstancia.repeticiones,
            descanso: ejInstancia.descansoSegundos ?? 30,
            reglas: ejInstancia.reglasPostura
          };

          const tieneIA =
            (Array.isArray(datos.reglas) && datos.reglas.length > 0) ||
            Boolean(datos.reglas?.reglaMotora) ||
            (Array.isArray(datos.reglas?.reglasSeguridad) &&
              datos.reglas.reglasSeguridad.length > 0);

          return (
            <div key={datos.idParaIA || index} className="routine-exercise-row">
              <div className="routine-media-frame">
                <ExerciseMedia
                  src={datos.videoUrl}
                  alt={datos.nombre}
                  variant="routine"
                  className="routine-media-asset"
                />
              </div>

              <div className="routine-exercise-body">
                <h4>{datos.nombre}</h4>
                {datos.descripcion && (
                  <p className="routine-exercise-cues">{datos.descripcion}</p>
                )}
                <div className="routine-dosage-pills tabular-nums">
                  <span className="dosage-pill">
                    <Repeat size={13} /> {datos.series} series
                  </span>
                  <span className="dosage-pill">
                    <Activity size={13} /> {datos.reps} repeticiones
                  </span>
                  <span className="dosage-pill">
                    <Clock size={13} /> {datos.descanso}s descanso
                  </span>
                </div>
              </div>

              <div className="routine-exercise-cta">
                {tieneIA ? (
                  <Link to={`/entrenar/${datos.idParaIA}`} className="boton-primario">
                    <Camera size={16} /> Entrenar IA 3D
                  </Link>
                ) : (
                  <span className="teal-pill">Pauta libre</span>
                )}
              </div>
            </div>
          );
        })}

        {listaEjercicios.length === 0 && (
          <div style={{ padding: '1.5rem', color: 'var(--color-texto-secundario)' }}>
            Esta rutina aún no contiene ejercicios.
          </div>
        )}
      </div>
    </article>
  );
}

export default TarjetaRutina;
