import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { BookOpen, CalendarClock, UserPlus, FileText, ExternalLink } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import './FisioDashboardPage.css';

import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/locale/es';
import 'react-big-calendar/lib/css/react-big-calendar.css';

import DashboardStats from '../components/DashboardStats';

moment.locale('es');
const localizer = momentLocalizer(moment);

const ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada (Asistió)',
  no_asistio: 'No asistió',
  cancelada: 'Cancelada'
};

function FisioDashboardPage() {
  const [pacientes, setPacientes] = useState([]);
  const [citas, setCitas] = useState([]);
  const [stats, setStats] = useState(null);
  const [cargando, setCargando] = useState(true);

  const [emailVincular, setEmailVincular] = useState('');

  // Estados del Calendario y Modal Clínico SOAP
  const [view, setView] = useState('month');
  const [date, setDate] = useState(new Date());
  const [citaSeleccionada, setCitaSeleccionada] = useState(null);

  const [estadoModal, setEstadoModal] = useState('confirmada');
  const [soapSubjetivo, setSoapSubjetivo] = useState('');
  const [soapObjetivo, setSoapObjetivo] = useState('');
  const [soapAnalisis, setSoapAnalisis] = useState('');
  const [soapPlan, setSoapPlan] = useState('');
  const [marcarCompletadaAlGuardar, setMarcarCompletadaAlGuardar] = useState(true);
  const [guardandoSoap, setGuardandoSoap] = useState(false);

  const navigate = useNavigate();

  const cargarDatos = useCallback(async () => {
    try {
      const [resPacientes, resCitas, resStats] = await Promise.all([
        api.get('/fisio/pacientes'),
        api.get('/fisio/citas'),
        api.get('/fisio/stats')
      ]);

      setPacientes(resPacientes.data);
      setStats(resStats.data);

      const eventos = resCitas.data
        .filter((c) => c.estado !== 'cancelada')
        .map((cita) => ({
          title: `${cita.paciente ? cita.paciente.nombre : '...'} (${cita.tipo})`,
          start: new Date(cita.fechaHoraInicio),
          end: new Date(cita.fechaHoraFin),
          datos: cita
        }));
      setCitas(eventos);
    } catch (error) {
      console.error('Error al cargar datos del dashboard', error);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const handleVincularPorEmail = async (e) => {
    e.preventDefault();
    if (!emailVincular.trim()) return;
    const toastId = toast.loading('Vinculando paciente a tu cartera...');
    try {
      await api.post('/fisio/pacientes/vincular', { email: emailVincular.trim() });
      toast.success('Paciente añadido a tu cartera clínica.', { id: toastId });
      setEmailVincular('');
      await cargarDatos();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se encontró ese paciente.', { id: toastId });
    }
  };

  const handleAsignarClick = (pacienteId) => {
    navigate(`/fisio/asignar/${pacienteId}`);
  };

  const handleSelectEvent = (evento) => {
    const c = evento.datos;
    setCitaSeleccionada(c);
    setEstadoModal(c.estado || 'confirmada');
    setSoapSubjetivo(c.notaClinica?.subjetivo || '');
    setSoapObjetivo(c.notaClinica?.objetivo || '');
    setSoapAnalisis(c.notaClinica?.analisis || '');
    setSoapPlan(c.notaClinica?.plan || '');
    setMarcarCompletadaAlGuardar(c.estado !== 'completada');
  };

  const cerrarModal = () => {
    setCitaSeleccionada(null);
  };

  const handleCambiarEstadoCita = async (nuevoEstado) => {
    if (!citaSeleccionada) return;
    setEstadoModal(nuevoEstado);
    const toastId = toast.loading('Actualizando estado de la cita...');
    try {
      await api.patch(`/fisio/citas/${citaSeleccionada.id}/estado`, { estado: nuevoEstado });
      toast.success(`Cita marcada como "${ETIQUETAS_ESTADO[nuevoEstado]}".`, { id: toastId });
      await cargarDatos();
      if (nuevoEstado === 'cancelada') {
        cerrarModal();
      } else {
        setCitaSeleccionada((prev) => (prev ? { ...prev, estado: nuevoEstado } : null));
      }
    } catch (error) {
      toast.error(error.response?.data?.msg || 'Error al actualizar estado.', { id: toastId });
    }
  };

  const handleGuardarSoap = async (e) => {
    e.preventDefault();
    if (!citaSeleccionada) return;
    setGuardandoSoap(true);
    const toastId = toast.loading('Guardando nota clínica SOAP...');
    try {
      const res = await api.put(`/fisio/citas/${citaSeleccionada.id}/nota-soap`, {
        subjetivo: soapSubjetivo,
        objetivo: soapObjetivo,
        analisis: soapAnalisis,
        plan: soapPlan,
        marcarCompletada: marcarCompletadaAlGuardar
      });

      toast.success('Nota de evolución SOAP guardada en la historia del paciente.', {
        id: toastId
      });
      setEstadoModal(res.data.estadoCita);
      await cargarDatos();
      cerrarModal();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'Error al guardar la nota SOAP.', { id: toastId });
    } finally {
      setGuardandoSoap(false);
    }
  };

  const obtenerEstiloEvento = (evento) => {
    const est = evento.datos?.estado;
    let backgroundColor = '#008080';
    if (est === 'completada') backgroundColor = '#15803D';
    else if (est === 'no_asistio') backgroundColor = '#B91C1C';
    else if (est === 'pendiente') backgroundColor = '#B45309';

    return {
      style: {
        backgroundColor,
        borderRadius: '6px',
        border: 'none',
        cursor: 'pointer',
        fontSize: '0.82rem'
      }
    };
  };

  return (
    <div className="dashboard-container">
      <h2>Panel Clínico del Fisioterapeuta</h2>

      <DashboardStats stats={stats} cargando={cargando} />

      <div className="dashboard-actions tarjeta">
        <Link to="/fisio/biblioteca" className="boton-primario">
          <BookOpen size={18} /> Biblioteca de Ejercicios
        </Link>
        <Link to="/fisio/horario" className="boton-secundario">
          <CalendarClock size={18} /> Configurar Agenda y Ausencias
        </Link>
      </div>

      <div className="dashboard-layout">
        {/* Columna 1: Calendario */}
        <div className="columna-calendario">
          <div className="dashboard-widget tarjeta" style={{ height: '620px' }}>
            <h3>Mi Agenda de Citas</h3>
            {cargando ? (
              <p>Cargando...</p>
            ) : (
              <Calendar
                localizer={localizer}
                events={citas}
                startAccessor="start"
                endAccessor="end"
                style={{ height: 510 }}
                messages={{
                  next: 'Siguiente',
                  previous: 'Anterior',
                  today: 'Hoy',
                  month: 'Mes',
                  week: 'Semana',
                  day: 'Día',
                  agenda: 'Agenda'
                }}
                views={['month', 'week', 'day', 'agenda']}
                view={view}
                onView={setView}
                date={date}
                onNavigate={setDate}
                onSelectEvent={handleSelectEvent}
                eventPropGetter={obtenerEstiloEvento}
              />
            )}
          </div>
        </div>

        {/* Columna 2: Cartera del Fisioterapeuta */}
        <div className="columna-pacientes">
          <div className="dashboard-widget tarjeta">
            <h3>Mi Cartera de Pacientes ({pacientes.length})</h3>

            <form
              onSubmit={handleVincularPorEmail}
              className="form-inline-categoria"
              style={{ marginBottom: '1.25rem' }}
            >
              <input
                type="email"
                placeholder="Incorporar paciente por email..."
                value={emailVincular}
                onChange={(e) => setEmailVincular(e.target.value)}
              />
              <button type="submit" className="boton-primario" title="Incorporar a mi cartera">
                <UserPlus size={18} />
              </button>
            </form>

            {cargando ? (
              <p>Cargando...</p>
            ) : (
              <ul className="lista-pacientes">
                {pacientes.length > 0 ? (
                  pacientes.map((paciente) => (
                    <li key={paciente.id}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <Link
                          to={`/fisio/paciente/${paciente.id}`}
                          className="nombre"
                          style={{ textDecoration: 'none', color: 'inherit', cursor: 'pointer' }}
                        >
                          {paciente.nombre}
                        </Link>
                        <span className="email">{paciente.email}</span>
                      </div>
                      <button
                        onClick={() => handleAsignarClick(paciente.id)}
                        className="boton-asignar"
                      >
                        Asignar Rutina
                      </button>
                    </li>
                  ))
                ) : (
                  <p style={{ color: 'var(--color-texto-secundario)', fontSize: '0.92rem' }}>
                    Aún no tienes pacientes en tu cartera. Se vinculan solos al reservar cita contigo o puedes añadirlos arriba por su email.
                  </p>
                )}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* MODAL CLÍNICO DE CITA + NOTA SOAP */}
      {citaSeleccionada && (
        <div className="modal-overlay" onClick={cerrarModal}>
          <div className="modal-contenido modal-cita-soap" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Gestión de Sesión y Evolución SOAP</h3>
              <button className="modal-cerrar" onClick={cerrarModal}>
                &times;
              </button>
            </div>

            <div className="modal-body">
              <div className="resumen-cita-top">
                <div>
                  <p style={{ marginBottom: '0.3rem' }}>
                    <strong>Paciente:</strong>{' '}
                    {citaSeleccionada.paciente ? citaSeleccionada.paciente.nombre : 'Desconocido'}
                  </p>
                  <p className="tabular-nums" style={{ marginBottom: '0.3rem', fontSize: '0.92rem' }}>
                    <strong>Fecha:</strong>{' '}
                    {new Date(citaSeleccionada.fechaHoraInicio).toLocaleDateString('es-ES')} a las{' '}
                    {new Date(citaSeleccionada.fechaHoraInicio).toLocaleTimeString('es-ES', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                  <span className="tag-tipo">{citaSeleccionada.tipo}</span>
                </div>

                {citaSeleccionada.paciente?.id && (
                  <Link
                    to={`/fisio/paciente/${citaSeleccionada.paciente.id}`}
                    className="link-ficha-modal"
                  >
                    Ver Ficha Completa <ExternalLink size={14} />
                  </Link>
                )}
              </div>

              <div className="caja-motivo" style={{ marginBottom: '1rem' }}>
                <strong>Motivo del paciente:</strong> {citaSeleccionada.motivo || 'Sin especificar.'}
              </div>

              <div className="fila-estado-cita">
                <label htmlFor="select-estado-cita">
                  <strong>Estado de asistencia:</strong>
                </label>
                <select
                  id="select-estado-cita"
                  value={estadoModal}
                  onChange={(e) => handleCambiarEstadoCita(e.target.value)}
                >
                  {Object.entries(ETIQUETAS_ESTADO).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <hr style={{ margin: '1rem 0', border: 'none', borderTop: '1px solid var(--color-borde)' }} />

              <form onSubmit={handleGuardarSoap} className="form-soap">
                <h4 className="soap-titulo">
                  <FileText size={17} /> Nota Clínica de Evolución (SOAP)
                </h4>

                <div className="soap-grid">
                  <div className="soap-campo">
                    <label>S — Subjetivo (Síntomas referidos)</label>
                    <textarea
                      rows="2"
                      value={soapSubjetivo}
                      onChange={(e) => setSoapSubjetivo(e.target.value)}
                      placeholder="Qué refiere hoy el paciente (dolor, rigidez, descanso)..."
                    />
                  </div>
                  <div className="soap-campo">
                    <label>O — Objetivo (Exploración física)</label>
                    <textarea
                      rows="2"
                      value={soapObjetivo}
                      onChange={(e) => setSoapObjetivo(e.target.value)}
                      placeholder="Balance articular, fuerza, palpación, test ortopédicos..."
                    />
                  </div>
                  <div className="soap-campo">
                    <label>A — Análisis / Valoración</label>
                    <textarea
                      rows="2"
                      value={soapAnalisis}
                      onChange={(e) => setSoapAnalisis(e.target.value)}
                      placeholder="Juicio fisioterapéutico y progresión funcional..."
                    />
                  </div>
                  <div className="soap-campo">
                    <label>P — Plan de Tratamiento</label>
                    <textarea
                      rows="2"
                      value={soapPlan}
                      onChange={(e) => setSoapPlan(e.target.value)}
                      placeholder="Técnicas aplicadas en camilla y ajuste de rutina..."
                    />
                  </div>
                </div>

                {estadoModal !== 'completada' && (
                  <label className="check-completar-soap">
                    <input
                      type="checkbox"
                      checked={marcarCompletadaAlGuardar}
                      onChange={(e) => setMarcarCompletadaAlGuardar(e.target.checked)}
                    />
                    Marcar automáticamente la cita como <strong>Completada</strong> al guardar la nota
                  </label>
                )}

                <div className="modal-footer-soap">
                  <button type="button" className="boton-secundario" onClick={cerrarModal}>
                    Cerrar
                  </button>
                  <button type="submit" className="boton-primario" disabled={guardandoSoap}>
                    {guardandoSoap ? 'Guardando...' : 'Guardar Nota SOAP'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FisioDashboardPage;
