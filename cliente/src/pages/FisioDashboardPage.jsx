import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { BookOpen, CalendarClock, UserPlus } from 'lucide-react';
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

function FisioDashboardPage() {
  const [pacientes, setPacientes] = useState([]);
  const [citas, setCitas] = useState([]);
  const [stats, setStats] = useState(null);
  const [cargando, setCargando] = useState(true);

  // Alta manual de paciente por email en consulta
  const [emailVincular, setEmailVincular] = useState('');

  // Estados del Calendario
  const [view, setView] = useState('month');
  const [date, setDate] = useState(new Date());
  const [citaSeleccionada, setCitaSeleccionada] = useState(null);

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
    setCitaSeleccionada(evento.datos);
  };

  const cerrarModal = () => {
    setCitaSeleccionada(null);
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
          <CalendarClock size={18} /> Configurar Horario
        </Link>
      </div>

      <div className="dashboard-layout">
        {/* Columna 1: Calendario */}
        <div className="columna-calendario">
          <div className="dashboard-widget tarjeta" style={{ height: '600px' }}>
            <h3>Mi Agenda de Citas</h3>
            {cargando ? (
              <p>Cargando...</p>
            ) : (
              <Calendar
                localizer={localizer}
                events={citas}
                startAccessor="start"
                endAccessor="end"
                style={{ height: 500 }}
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
                eventPropGetter={() => ({ style: { cursor: 'pointer' } })}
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
              <button
                type="submit"
                className="boton-primario"
                title="Incorporar a mi cartera"
              >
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

      {citaSeleccionada && (
        <div className="modal-overlay" onClick={cerrarModal}>
          <div className="modal-contenido" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Detalles de la Cita</h3>
              <button className="modal-cerrar" onClick={cerrarModal}>
                &times;
              </button>
            </div>
            <div className="modal-body">
              <p>
                <strong>Paciente:</strong>{' '}
                {citaSeleccionada.paciente ? citaSeleccionada.paciente.nombre : 'Desconocido'}
              </p>
              <p>
                <strong>Tipo:</strong> <span className="tag-tipo">{citaSeleccionada.tipo}</span>
              </p>
              <hr />
              <p className="tabular-nums">
                <strong>Fecha:</strong>{' '}
                {new Date(citaSeleccionada.fechaHoraInicio).toLocaleDateString('es-ES')}
              </p>
              <p className="tabular-nums">
                <strong>Hora:</strong>{' '}
                {new Date(citaSeleccionada.fechaHoraInicio).toLocaleTimeString('es-ES', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
              <hr />
              <p>
                <strong>Motivo / Notas del paciente:</strong>
              </p>
              <div className="caja-motivo">{citaSeleccionada.motivo || 'Sin notas.'}</div>
            </div>
            <div className="modal-footer">
              <button className="boton-secundario" onClick={cerrarModal}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FisioDashboardPage;
