import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  FileText,
  Plus,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Camera,
  Upload,
  ArrowLeft
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import api from '../api';
import toast from 'react-hot-toast';

function PacienteDetallePage() {
  const { id } = useParams();

  const [paciente, setPaciente] = useState(null);
  const [resultados, setResultados] = useState([]);
  const [rutinas, setRutinas] = useState([]);
  const [notasSoap, setNotasSoap] = useState([]);
  const [ejercicioFiltro, setEjercicioFiltro] = useState('todos');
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
      setResultados(resResultados.data || []);
      setRutinas(resRutinas.data || []);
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

  const nombresEjerciciosDisponibles = useMemo(() => {
    const nombres = new Set();
    resultados.forEach((r) => {
      if (r.Ejercicio?.nombreEjercicio) {
        nombres.add(r.Ejercicio.nombreEjercicio);
      }
    });
    return Array.from(nombres);
  }, [resultados]);

  const resultadosFiltrados = useMemo(() => {
    if (ejercicioFiltro === 'todos') return resultados;
    return resultados.filter((r) => r.Ejercicio?.nombreEjercicio === ejercicioFiltro);
  }, [resultados, ejercicioFiltro]);

  // Serie temporal cronológica (antiguo -> reciente) para las gráficas Recharts
  const serieEvolutiva = useMemo(() => {
    return [...resultadosFiltrados]
      .reverse()
      .map((r, idx) => {
        const fechaObj = new Date(r.fecha);
        const etiquetaFecha = fechaObj.toLocaleDateString('es-ES', {
          day: '2-digit',
          month: '2-digit'
        });
        const eva = r.dolorEva ?? (r.dolor ? 6 : 0);
        return {
          id: r.id,
          sesionLabel: `${etiquetaFecha} (#${idx + 1})`,
          ejercicio: r.Ejercicio?.nombreEjercicio || 'Sesión',
          eva,
          romMin:
            r.anguloMinAlcanzado !== null && r.anguloMinAlcanzado !== undefined
              ? Math.round(r.anguloMinAlcanzado)
              : null,
          romMax:
            r.anguloMaxAlcanzado !== null && r.anguloMaxAlcanzado !== undefined
              ? Math.round(r.anguloMaxAlcanzado)
              : null,
          precision:
            r.precisionPosturalPct !== null && r.precisionPosturalPct !== undefined
              ? Number(r.precisionPosturalPct)
              : null,
          repsValidas: r.repeticionesValidas ?? 0,
          repsCompensadas: r.repeticionesIncorrectas ?? 0
        };
      });
  }, [resultadosFiltrados]);

  const resumenClinico = useMemo(() => {
    if (resultadosFiltrados.length === 0) return null;

    const conPrecision = resultadosFiltrados.filter(
      (r) => r.precisionPosturalPct !== null && r.precisionPosturalPct !== undefined
    );
    const precisionMedia =
      conPrecision.length > 0
        ? (
            conPrecision.reduce((acc, r) => acc + Number(r.precisionPosturalPct), 0) /
            conPrecision.length
          ).toFixed(1)
        : null;

    const ultimo = resultadosFiltrados[0];
    const ultimoEva = ultimo.dolorEva ?? (ultimo.dolor ? 6 : 0);

    const totalValidas = resultadosFiltrados.reduce(
      (acc, r) => acc + (Number(r.repeticionesValidas) || 0),
      0
    );
    const totalComp = resultadosFiltrados.reduce(
      (acc, r) => acc + (Number(r.repeticionesIncorrectas) || 0),
      0
    );

    return {
      totalSesiones: resultadosFiltrados.length,
      precisionMedia,
      ultimoEva,
      totalValidas,
      totalComp
    };
  }, [resultadosFiltrados]);

  const handleRevisarAlerta = async (resultadoId) => {
    const toastId = toast.loading('Registrando revisión clínica...');
    try {
      await api.patch(`/fisio/alertas/${resultadoId}/revisar`);
      setResultados((prev) =>
        prev.map((r) => (r.id === resultadoId ? { ...r, alertaRevisada: true } : r))
      );
      toast.success('Alerta clínica marcada como revisada.', { id: toastId });
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Error al revisar la alerta.', { id: toastId });
    }
  };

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
      <div className="page-shell-wide" aria-busy="true">
        <div className="skeleton-block" style={{ height: '88px', marginBottom: '1.5rem' }} />
        <div className="skeleton-block" style={{ height: '240px' }} />
      </div>
    );
  }
  if (!paciente) {
    return (
      <div className="page-shell-wide">
        <div className="empty-state-box">
          <h3>Paciente no encontrado o fuera de tu cartera</h3>
          <p>Comprueba que el paciente siga vinculado a tu cartera clínica activa.</p>
          <Link to="/fisio/dashboard" className="boton-primario">
            Volver al Panel Clínico
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell-wide">
      <Link to="/fisio/dashboard" className="clinical-breadcrumb">
        <ArrowLeft size={15} /> Volver al Panel Clínico
      </Link>

      {/* Cabecera */}
      <div className="ficha-header tarjeta">
        <div>
          <h1>{paciente.nombre}</h1>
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
                <div className="rutina-mini-header">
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
                        &bull; {ej.nombreEjercicio}{' '}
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

      <hr className="ficha-divisor" />

      {/* SECCIÓN 2: EVOLUCIÓN BIOMECÁNICA 3D Y CURVA DE DOLOR EVA */}
      <div className="seccion-ficha">
        <div className="cabecera-analitica">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
            <Activity size={20} color="var(--color-principal)" /> Evolución Biomecánica 3D y Dolor (EVA)
          </h3>

          {nombresEjerciciosDisponibles.length > 0 && (
            <select
              aria-label="Filtrar gráficas por ejercicio"
              className="select-filtro-ejercicio"
              value={ejercicioFiltro}
              onChange={(e) => setEjercicioFiltro(e.target.value)}
            >
              <option value="todos">Todos los ejercicios ({resultados.length})</option>
              {nombresEjerciciosDisponibles.map((nom) => (
                <option key={nom} value={nom}>
                  {nom}
                </option>
              ))}
            </select>
          )}
        </div>

        {resultadosFiltrados.length === 0 ? (
          <div className="tarjeta" style={{ padding: '1.25rem', color: 'var(--color-texto-secundario)' }}>
            En cuanto el paciente complete su primera sesión guiada por IA 3D aparecerán aquí sus curvas de rango articular (ROM), precisión postural y evolución del dolor EVA.
          </div>
        ) : (
          <>
            {resumenClinico && (
              <div className="ficha-kpis-strip tabular-nums">
                <div className="ficha-kpi tarjeta">
                  <span>Sesiones Evaluadas</span>
                  <strong>{resumenClinico.totalSesiones}</strong>
                </div>
                <div className="ficha-kpi tarjeta">
                  <span>Precisión Postural Media</span>
                  <strong>
                    {resumenClinico.precisionMedia !== null
                      ? `${resumenClinico.precisionMedia}%`
                      : 'N/A'}
                  </strong>
                </div>
                <div className="ficha-kpi tarjeta">
                  <span>Último Dolor Registrado</span>
                  <strong
                    className={
                      resumenClinico.ultimoEva >= 7
                        ? 'texto-peligro'
                        : resumenClinico.ultimoEva >= 4
                          ? 'texto-aviso'
                          : 'texto-exito'
                    }
                  >
                    EVA {resumenClinico.ultimoEva} / 10
                  </strong>
                </div>
                <div className="ficha-kpi tarjeta">
                  <span>Calidad de Repeticiones</span>
                  <strong>
                    {resumenClinico.totalValidas} ok
                    <small> · {resumenClinico.totalComp} comp.</small>
                  </strong>
                </div>
              </div>
            )}

            <div className="graficas-evolucion-grid">
              {/* Gráfica 1: ROM 3D (Mín / Máx) y Precisión Postural */}
              <div className="tarjeta grafica-clinica-card">
                <h4>Rango Articular 3D (ROM Mínº / Máxº) y Precisión (%)</h4>
                <div style={{ width: '100%', height: 270 }}>
                  <ResponsiveContainer>
                    <ComposedChart data={serieEvolutiva}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DAE5E5" />
                      <XAxis dataKey="sesionLabel" tick={{ fontSize: 12 }} />
                      <YAxis
                        yAxisId="grados"
                        domain={[0, 180]}
                        unit="°"
                        tick={{ fontSize: 12 }}
                      />
                      <YAxis
                        yAxisId="pct"
                        orientation="right"
                        domain={[0, 100]}
                        unit="%"
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #DAE5E5',
                          boxShadow: '0 4px 12px rgba(22,41,42,0.08)'
                        }}
                      />
                      <Legend />
                      <Line
                        yAxisId="grados"
                        type="monotone"
                        dataKey="romMax"
                        name="ROM Máx (°)"
                        stroke="#008080"
                        strokeWidth={2.5}
                        connectNulls
                      />
                      <Line
                        yAxisId="grados"
                        type="monotone"
                        dataKey="romMin"
                        name="ROM Mín (°)"
                        stroke="#2F4858"
                        strokeWidth={2.5}
                        connectNulls
                      />
                      <Line
                        yAxisId="pct"
                        type="monotone"
                        dataKey="precision"
                        name="Precisión (%)"
                        stroke="#15803D"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        connectNulls
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Gráfica 2: Curva de Dolor EVA (0-10) + Repeticiones Válidas vs Compensadas */}
              <div className="tarjeta grafica-clinica-card">
                <h4>Curva de Dolor EVA (0–10) y Repeticiones por Sesión</h4>
                <div style={{ width: '100%', height: 270 }}>
                  <ResponsiveContainer>
                    <ComposedChart data={serieEvolutiva}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DAE5E5" />
                      <XAxis dataKey="sesionLabel" tick={{ fontSize: 12 }} />
                      <YAxis yAxisId="reps" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis
                        yAxisId="eva"
                        orientation="right"
                        domain={[0, 10]}
                        allowDecimals={false}
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #DAE5E5',
                          boxShadow: '0 4px 12px rgba(22,41,42,0.08)'
                        }}
                      />
                      <Legend />
                      <ReferenceLine
                        yAxisId="eva"
                        y={7}
                        stroke="#B91C1C"
                        strokeDasharray="4 4"
                        label={{ value: 'Umbral Alerta EVA 7', position: 'insideTopRight', fill: '#B91C1C', fontSize: 11 }}
                      />
                      <Bar
                        yAxisId="reps"
                        dataKey="repsValidas"
                        name="Reps válidas"
                        stackId="reps"
                        fill="#88D498"
                        barSize={24}
                      />
                      <Bar
                        yAxisId="reps"
                        dataKey="repsCompensadas"
                        name="Compensadas"
                        stackId="reps"
                        fill="#F59E0B"
                        radius={[4, 4, 0, 0]}
                        barSize={24}
                      />
                      <Line
                        yAxisId="eva"
                        type="monotone"
                        dataKey="eva"
                        name="Dolor EVA (0-10)"
                        stroke="#B91C1C"
                        strokeWidth={2.5}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <hr className="ficha-divisor" />

      {/* SECCIÓN 3: NOTAS CLÍNICAS DE EVOLUCIÓN (SOAP) */}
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
                      <span className="etiqueta-soap">S &middot; Subjetivo</span>
                      <p>{nota.subjetivo}</p>
                    </div>
                  )}
                  {nota.objetivo && (
                    <div>
                      <span className="etiqueta-soap">O &middot; Objetivo</span>
                      <p>{nota.objetivo}</p>
                    </div>
                  )}
                  {nota.analisis && (
                    <div>
                      <span className="etiqueta-soap">A &middot; Análisis</span>
                      <p>{nota.analisis}</p>
                    </div>
                  )}
                  {nota.plan && (
                    <div>
                      <span className="etiqueta-soap">P &middot; Plan</span>
                      <p>{nota.plan}</p>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <hr className="ficha-divisor" />

      {/* SECCIÓN 4: REGISTRO DETALLADO DE TELEREHABILITACIÓN */}
      <div className="seccion-ficha">
        <h3>Registro Detallado de Sesiones en Casa</h3>

        <div className="tabla-resultados-wrapper tarjeta">
          {resultadosFiltrados.length === 0 ? (
            <p style={{ padding: '1.25rem', color: 'var(--color-texto-secundario)' }}>
              Este paciente aún no ha registrado sesiones de rehabilitación.
            </p>
          ) : (
            <table className="tabla-resultados">
              <thead>
                <tr>
                  <th>Fecha / Fuente</th>
                  <th>Ejercicio</th>
                  <th>Series y Reps</th>
                  <th>ROM 3D / Precisión</th>
                  <th>Esfuerzo</th>
                  <th>Dolor (EVA)</th>
                  <th>Comentarios</th>
                </tr>
              </thead>
              <tbody>
                {resultadosFiltrados.map((res) => {
                  const eva = res.dolorEva ?? (res.dolor ? 6 : 0);
                  const esVideoSubido = res.modoFuente === 'video_subido';
                  return (
                    <tr key={res.id}>
                      <td className="tabular-nums">
                        {new Date(res.fecha).toLocaleDateString('es-ES')}
                        <br />
                        <small style={{ color: 'var(--color-texto-secundario)' }}>
                          {new Date(res.fecha).toLocaleTimeString('es-ES', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </small>
                        <div className="badge-fuente-sesion">
                          {esVideoSubido ? <Upload size={11} /> : <Camera size={11} />}
                          {esVideoSubido ? 'Vídeo' : 'Webcam'}
                        </div>
                      </td>
                      <td>
                        <strong>
                          {res.Ejercicio ? res.Ejercicio.nombreEjercicio : 'Ejercicio eliminado'}
                        </strong>
                      </td>
                      <td className="tabular-nums">
                        <div>{res.seriesCompletadas ?? 0} series</div>
                        <small className="detalle-reps-tabla">
                          <span className="texto-exito">{res.repeticionesValidas ?? 0} ok</span>
                          {(res.repeticionesIncorrectas ?? 0) > 0 && (
                            <span className="texto-aviso">
                              {' '}
                              &middot; {res.repeticionesIncorrectas} comp.
                            </span>
                          )}
                        </small>
                      </td>
                      <td className="tabular-nums">
                        <div>
                          {res.anguloMinAlcanzado !== null && res.anguloMaxAlcanzado !== null
                            ? `${Math.round(res.anguloMinAlcanzado)}°–${Math.round(res.anguloMaxAlcanzado)}°`
                            : 'N/A'}
                        </div>
                        {res.precisionPosturalPct !== null &&
                          res.precisionPosturalPct !== undefined && (
                            <small style={{ color: 'var(--color-texto-secundario)' }}>
                              Precisión: {res.precisionPosturalPct}%
                            </small>
                          )}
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
                          <div className="celda-eva-alta">
                            <span className="tag-dolor si">
                              <AlertTriangle size={14} /> EVA {eva}/10
                            </span>
                            {res.alertaRevisada ? (
                              <span className="badge-alerta-revisada">
                                <CheckCircle2 size={12} /> Revisada
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn-revisar-inline"
                                onClick={() => handleRevisarAlerta(res.id)}
                              >
                                Marcar revisada
                              </button>
                            )}
                          </div>
                        ) : eva >= 4 ? (
                          <span className="texto-aviso" style={{ fontWeight: 700 }}>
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
