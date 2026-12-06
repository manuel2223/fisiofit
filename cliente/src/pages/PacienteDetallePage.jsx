import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { FileText, Plus, AlertTriangle } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import './PacienteDetallePage.css';

function PacienteDetallePage() {
  const { id } = useParams();

  const [paciente, setPaciente] = useState(null);
  const [resultados, setResultados] = useState([]);
  const [rutinas, setRutinas] = useState([]);
  const [notasSoap, setNotasSoap] = useState([]);
  const [cargando, setCargando] = useState(true);

  const cargarDatos = useCallback(async () => {
    try {
      const [resPaciente, resResultados, resRutinas, resSoap] = await Promise.all([
        api.get(`/fisio/paciente/${id}`),
        api.get(`/fisio/paciente/${id}/resultados`),
        api.get(`/fisio/paciente/${id}/rutinas`),
        api.get(`/fisio/paciente/${id}/notas-soap`)
      ]);

      setPaciente(resPaciente.data);
      setResultados(resResultados.data);
      setRutinas(resRutinas.data);
      setNotasSoap(resSoap.data || []);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.msg || 'Error al cargar la ficha del paciente.');
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const borrarRutinaReal = async (rutinaId) => {
    const toastId = toast.loading('Eliminando rutina...');
    try {
      await api.delete(`/fisio/rutinas/${rutinaId}`);
      setRutinas((current) => current.filter((r) => r.id !== rutinaId));
      toast.success('Rutina eliminada.', { id: toastId });
    } catch {
      toast.error('No se pudo eliminar la rutina.', { id: toastId });
    }
  };

  const handleDeleteRutina = (rutinaId) => {
    toast(
      (t) => (
        <div className="toast-confirmacion">
          <p>¿Eliminar esta rutina permanentemente?</p>
          <div className="toast-botones">
            <button
              onClick={() => {
                toast.dismiss(t.id);
                borrarRutinaReal(rutinaId);
              }}
              className="btn-toast-confirmar"
            >
              Sí, eliminar
            </button>
            <button onClick={() => toast.dismiss(t.id)} className="btn-toast-cancelar">
              Cancelar
            </button>
          </div>
        </div>
      ),
      { duration: 5000, style: { border: '1px solid #B91C1C', padding: '16px' } }
    );
  };

  if (cargando) {
    return (
      <div className="ficha-container">
        <h2>Cargando historia clínica...</h2>
      </div>
    );
  }
  if (!paciente) {
    return (
      <div className="ficha-container">
        <h2>Paciente no encontrado o fuera de tu cartera</h2>
      </div>
    );
  }

  return (
    <div className="ficha-container">
      {/* Cabecera */}
      <div className="ficha-header tarjeta">
        <div>
          <h2>{paciente.nombre}</h2>
          <p className="email-text">{paciente.email}</p>
        </div>
        <Link to={`/fisio/asignar/${paciente.id}`} className="boton-primario">
          <Plus size={18} /> Asignar Nueva Rutina
        </Link>
      </div>

      {/* SECCIÓN 1: RUTINAS ACTIVAS */}
      <div className="seccion-ficha">
        <h3>Rutinas Pautadas</h3>

        <div className="grid-rutinas">
          {rutinas.length === 0 ? (
            <p style={{ color: 'var(--color-texto-secundario)' }}>
              No tiene rutinas asignadas actualmente.
            </p>
          ) : (
            rutinas.map((rutina) => (
              <div key={rutina.id} className="tarjeta tarjeta-rutina-mini">
                <div className="rutina-header">
                  <h4>{rutina.nombre}</h4>
                  <button
                    onClick={() => handleDeleteRutina(rutina.id)}
                    className="boton-borrar-texto"
                    title="Eliminar Rutina"
                  >
                    Eliminar
                  </button>
                </div>

                <ul className="lista-ejercicios-mini">
                  {rutina.ejercicios &&
                    rutina.ejercicios.map((ej) => (
                      <li key={ej.id}>
                        • {ej.nombreEjercicio}{' '}
                        <span className="detalle-rep tabular-nums">
                          ({ej.series}x{ej.repeticiones})
                        </span>
                      </li>
                    ))}
                </ul>
                <small className="fecha-creacion tabular-nums">
                  Asignada el: {new Date(rutina.createdAt).toLocaleDateString('es-ES')}
                </small>
              </div>
            ))
          )}
        </div>
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid var(--color-borde)', margin: '2rem 0' }} />

      {/* SECCIÓN 2: NOTAS CLÍNICAS DE EVOLUCIÓN (SOAP) */}
      <div className="seccion-ficha">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileText size={20} color="var(--color-principal)" /> Historia Clínica de Consultas (Notas SOAP)
        </h3>

        {notasSoap.length === 0 ? (
          <div className="tarjeta" style={{ color: 'var(--color-texto-secundario)', padding: '1.25rem' }}>
            Aún no se han registrado notas clínicas SOAP en las citas presenciales de este paciente. Puedes redactarlas haciendo clic sobre una cita en tu calendario.
          </div>
        ) : (
          <div className="lista-notas-soap">
            {notasSoap.map((nota) => (
              <article key={nota.id} className="tarjeta nota-soap-card">
                <header className="nota-soap-header">
                  <div>
                    <strong className="tabular-nums">
                      {nota.cita?.fechaHoraInicio
                        ? new Date(nota.cita.fechaHoraInicio).toLocaleDateString('es-ES', {
                            day: '2-digit',
                            month: 'long',
                            year: 'numeric'
                          })
                        : new Date(nota.createdAt).toLocaleDateString('es-ES')}
                    </strong>
                    {nota.cita?.tipo && <span className="badge-soap-tipo">{nota.cita.tipo}</span>}
                  </div>
                  <span className="autor-soap">
                    Fisioterapeuta: {nota.fisioterapeuta?.nombre || 'Clínica'}
                    {nota.fisioterapeuta?.numColegiado
                      ? ` (${nota.fisioterapeuta.numColegiado})`
                      : ''}
                  </span>
                </header>

                <div className="nota-soap-bloques">
                  {nota.subjetivo && (
                    <div>
                      <span className="etiqueta-soap">S · Subjetivo</span>
                      <p>{nota.subjetivo}</p>
                    </div>
                  )}
                  {nota.objetivo && (
                    <div>
                      <span className="etiqueta-soap">O · Objetivo</span>
                      <p>{nota.objetivo}</p>
                    </div>
                  )}
                  {nota.analisis && (
                    <div>
                      <span className="etiqueta-soap">A · Análisis</span>
                      <p>{nota.analisis}</p>
                    </div>
                  )}
                  {nota.plan && (
                    <div>
                      <span className="etiqueta-soap">P · Plan</span>
                      <p>{nota.plan}</p>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid var(--color-borde)', margin: '2rem 0' }} />

      {/* SECCIÓN 3: HISTORIAL DE TELEREHABILITACIÓN */}
      <div className="seccion-ficha">
        <h3>Historial de Entrenamiento en Casa</h3>

        <div className="tabla-resultados-wrapper tarjeta">
          {resultados.length === 0 ? (
            <p style={{ padding: '1.25rem', color: 'var(--color-texto-secundario)' }}>
              Este paciente aún no ha registrado sesiones de rehabilitación.
            </p>
          ) : (
            <table className="tabla-resultados">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Ejercicio</th>
                  <th>Dificultad</th>
                  <th>Dolor (EVA)</th>
                  <th>Comentarios</th>
                </tr>
              </thead>
              <tbody>
                {resultados.map((res) => {
                  const eva = res.dolorEva ?? (res.dolor ? 6 : 0);
                  return (
                    <tr key={res.id}>
                      <td className="tabular-nums">
                        {new Date(res.fecha).toLocaleDateString('es-ES')} <br />
                        <small>
                          {new Date(res.fecha).toLocaleTimeString('es-ES', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </small>
                      </td>
                      <td>
                        <strong>
                          {res.Ejercicio ? res.Ejercicio.nombreEjercicio : 'Ejercicio eliminado'}
                        </strong>
                      </td>
                      <td>
                        <span
                          className={`tag-dificultad ${res.dificultad.replace(' ', '-').toLowerCase()}`}
                        >
                          {res.dificultad}
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {eva >= 7 ? (
                          <span className="tag-dolor si" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <AlertTriangle size={14} /> EVA {eva}/10
                          </span>
                        ) : eva >= 4 ? (
                          <span style={{ color: 'var(--color-aviso)', fontWeight: 700 }}>
                            EVA {eva}/10
                          </span>
                        ) : (
                          <span className="tag-dolor no">EVA {eva}/10</span>
                        )}
                      </td>
                      <td className="col-comentarios">
                        {res.comentarios || <span style={{ opacity: 0.4 }}>-</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

export default PacienteDetallePage;
