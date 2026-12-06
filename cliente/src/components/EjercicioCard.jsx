import React from 'react';
import './EjercicioCard.css';

const EjercicioCard = ({ ejercicio, children }) => {
  const tieneReglasIA =
    (Array.isArray(ejercicio.reglasPostura) && ejercicio.reglasPostura.length > 0) ||
    Boolean(ejercicio.reglasPostura?.reglaMotora);

  const esOficial = ejercicio.esOficial ?? ejercicio.fisioterapeutaId === null;

  return (
    <div className="card-ejercicio">
      <div className="card-imagen-container">
        <img
          src={ejercicio.videoUrl || 'https://placehold.co/300x200/E6F4F4/008080?text=FisioFit'}
          alt={ejercicio.nombre}
          loading="lazy"
          className="card-imagen"
          onError={(e) => {
            e.target.src = 'https://placehold.co/300x200/E6F4F4/008080?text=Sin+Vista';
          }}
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
