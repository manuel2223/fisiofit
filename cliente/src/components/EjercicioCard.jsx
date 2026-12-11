import React from 'react';
import ExerciseMedia from './ExerciseMedia';

const EjercicioCard = ({ ejercicio, children }) => {
  const tieneReglasIA =
    (Array.isArray(ejercicio.reglasPostura) && ejercicio.reglasPostura.length > 0) ||
    Boolean(ejercicio.reglasPostura?.reglaMotora) ||
    (Array.isArray(ejercicio.reglasPostura?.reglasSeguridad) &&
      ejercicio.reglasPostura.reglasSeguridad.length > 0);

  const esOficial = ejercicio.esOficial ?? ejercicio.fisioterapeutaId === null;

  return (
    <div className="card-ejercicio">
      <div className="card-imagen-container">
        <ExerciseMedia
          src={ejercicio.videoUrl}
          alt={ejercicio.nombre}
          variant="card"
          className="card-imagen"
        />

        <span className={`card-origen-badge ${esOficial ? 'oficial' : 'propio'}`}>
          {esOficial ? 'Oficial' : 'Mío'}
        </span>

        <span className="card-badge">
          {ejercicio.categoria
            ? ejercicio.categoria.nombre
            : ejercicio.Categoria
              ? ejercicio.Categoria.nombre
              : 'General'}
        </span>

        {tieneReglasIA && <span className="card-ia-badge">IA Activa</span>}
      </div>

      <div className="card-contenido">
        <h4 className="card-titulo" title={ejercicio.nombre}>
          {ejercicio.nombre}
        </h4>

        <div className="card-actions">{children}</div>
      </div>
    </div>
  );
};

export default EjercicioCard;
