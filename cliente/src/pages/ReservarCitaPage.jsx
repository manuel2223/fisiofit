import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Calendar from 'react-calendar';
import { Stethoscope, CalendarCheck, Clock } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import 'react-calendar/dist/Calendar.css';

const TIPOS_CITA = [
  'Valoración Inicial',
  'Rehabilitación',
  'Masaje Deportivo',
  'Masaje Relajante',
  'Punción Seca'
];

function formatearFechaISO(date) {
  const anio = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function ReservarCitaPage() {
  const [fechaSeleccionada, setFechaSeleccionada] = useState(new Date());

  const [listaFisios, setListaFisios] = useState([]);
  const [fisioSeleccionado, setFisioSeleccionado] = useState('');
  const [diasActivosFisio, setDiasActivosFisio] = useState([1, 2, 3, 4, 5]);
  const [bloqueosFisio, setBloqueosFisio] = useState([]);

  const [slotsDisponibles, setSlotsDisponibles] = useState([]);
  const [horariosOcupados, setHorariosOcupados] = useState([]);
  const [motivoNoDisponible, setMotivoNoDisponible] = useState(null);

  const [horaSeleccionada, setHoraSeleccionada] = useState(null);
  const [tipoCita, setTipoCita] = useState('Rehabilitación');
  const [motivo, setMotivo] = useState('');

  const [cargandoHoras, setCargandoHoras] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/auth/fisioterapeutas')
      .then((res) => {
        setListaFisios(res.data || []);
        if (res.data?.length > 0) {
          setFisioSeleccionado(res.data[0].id);
        }
      })
      .catch((err) => console.error('Error cargando fisioterapeutas', err));
  }, []);

  useEffect(() => {
    if (!fisioSeleccionado) return;
    api
      .get(`/citas/resumen-agenda/${fisioSeleccionado}`)
      .then((res) => {
        setDiasActivosFisio(res.data.diasActivos || []);
        setBloqueosFisio(res.data.bloqueosProximos || []);
      })
      .catch(() => {
        setDiasActivosFisio([1, 2, 3, 4, 5]);
        setBloqueosFisio([]);
      });
  }, [fisioSeleccionado]);

  const fisioActual = useMemo(
    () => listaFisios.find((f) => Number(f.id) === Number(fisioSeleccionado)) || null,
    [listaFisios, fisioSeleccionado]
  );

  const deshabilitarDiaCalendario = ({ date, view }) => {
    if (view !== 'month') return false;

    if (!diasActivosFisio.includes(date.getDay())) {
      return true;
    }

    const inicioTile = new Date(date);
    inicioTile.setHours(0, 0, 0, 0);
    const finTile = new Date(date);
    finTile.setHours(23, 59, 59, 999);

    return bloqueosFisio.some((b) => {
      if (!b.todoElDia) return false;
      const bIni = new Date(b.fechaInicio);
      const bFin = new Date(b.fechaFin);
      return bIni < finTile && bFin > inicioTile;
    });
  };

  useEffect(() => {
    if (!fisioSeleccionado) return;

    setHoraSeleccionada(null);
    setSlotsDisponibles([]);
    setHorariosOcupados([]);
    setMotivoNoDisponible(null);
    setCargandoHoras(true);

    const fechaFormatoAPI = formatearFechaISO(fechaSeleccionada);

    api
      .get(`/citas/disponibilidad/${fechaFormatoAPI}?fisioId=${fisioSeleccionado}`)
      .then((respuesta) => {
        setSlotsDisponibles(respuesta.data.slots || []);
        setHorariosOcupados(respuesta.data.ocupadas || []);
        setMotivoNoDisponible(respuesta.data.motivoNoDisponible || null);
      })
      .catch(() => {
        toast.error('No se pudo consultar la disponibilidad horaria.');
      })
      .finally(() => setCargandoHoras(false));
  }, [fechaSeleccionada, fisioSeleccionado]);

  const handleConfirmarReserva = async () => {
    if (!horaSeleccionada) {
      toast.error('Selecciona una franja horaria disponible.');
      return;
    }

    const toastId = toast.loading('Confirmando reserva...');
    const fechaFormatoAPI = formatearFechaISO(fechaSeleccionada);

    try {
      await api.post('/citas/reservar', {
        fisioId: Number(fisioSeleccionado),
        fecha: fechaFormatoAPI,
        hora: horaSeleccionada,
        tipo: tipoCita,
        motivo
      });

      toast.success('Cita confirmada correctamente.', { id: toastId });
      navigate('/mi-cuenta');
    } catch (error) {
      const msg = error.response?.data?.msg || 'Error al reservar la cita.';
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="page-shell">
      <header className="page-header">
        <div>
          <h1>Reservar cita presencial</h1>
          <p className="page-subtitle">
            Elige tu fisioterapeuta colegiado y consulta las franjas libres en tiempo real.
          </p>
        </div>
      </header>

      <div className="booking-grid">
        {/* COLUMNA 1: PROFESIONAL Y CALENDARIO */}
        <section className="panel-clinico">
          <div className="panel-clinico-head">
            <h2>Profesional y Fecha</h2>
            {fisioActual?.numColegiado && (
              <span className="teal-pill tabular-nums">Col. {fisioActual.numColegiado}</span>
            )}
          </div>

          <div className="panel-clinico-body">
            <div className="form-grupo">
              <label htmlFor="select-fisio-reserva">Fisioterapeuta</label>
              <select
                id="select-fisio-reserva"
                value={fisioSeleccionado}
                onChange={(e) => setFisioSeleccionado(e.target.value)}
              >
                {listaFisios.map((fisio) => (
                  <option key={fisio.id} value={fisio.id}>
                    {fisio.nombre}
                    {fisio.especialidad ? ` — ${fisio.especialidad}` : ''}
                  </option>
                ))}
              </select>
            </div>

            {fisioActual && (
              <div className="fisio-selected-banner">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Stethoscope size={16} />
                  <strong>{fisioActual.nombre}</strong>
                </span>
                <span>{fisioActual.especialidad || 'Fisioterapia Clínica'}</span>
              </div>
            )}

            <div className="booking-calendar-wrap">
              <Calendar
                locale="es-ES"
                onChange={setFechaSeleccionada}
                value={fechaSeleccionada}
                minDate={new Date()}
                tileDisabled={deshabilitarDiaCalendario}
              />
            </div>

            <div className="calendar-legend">
              <span className="calendar-legend-item">
                <span className="legend-swatch active" /> Seleccionado
              </span>
              <span className="calendar-legend-item">
                <span className="legend-swatch today" /> Hoy
              </span>
              <span className="calendar-legend-item">
                <span className="legend-swatch off" /> No laborable / ausencia
              </span>
            </div>
          </div>
        </section>

        {/* COLUMNA 2: MOTIVO Y HUECOS HORARIOS */}
        <section className="panel-clinico">
          <div className="panel-clinico-head">
            <h2>Detalles y Horario</h2>
            <span className="booking-date-pill">
              {fechaSeleccionada.toLocaleDateString('es-ES', {
                weekday: 'short',
                day: 'numeric',
                month: 'long'
              })}
            </span>
          </div>

          <div className="panel-clinico-body">
            <div className="form-grupo">
              <label htmlFor="select-tipo-sesion">Tipo de consulta</label>
              <select
                id="select-tipo-sesion"
                value={tipoCita}
                onChange={(e) => setTipoCita(e.target.value)}
              >
                {TIPOS_CITA.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grupo">
              <label htmlFor="motivo-consulta">Motivo o sintomatología (opcional)</label>
              <textarea
                id="motivo-consulta"
                rows="2"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej: Dolor en cara anterior de rodilla tras correr..."
              />
            </div>

            <div className="slots-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={16} color="var(--color-principal)" /> Franjas disponibles
              </span>
              {!cargandoHoras && slotsDisponibles.length > 0 && (
                <span className="mint-pill tabular-nums">
                  {slotsDisponibles.filter((h) => !horariosOcupados.includes(h)).length} libres
                </span>
              )}
            </div>

            {cargandoHoras ? (
              <div className="slots-grid" aria-busy="true">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="skeleton-block" style={{ height: '40px' }} />
                ))}
              </div>
            ) : slotsDisponibles.length === 0 ? (
              <div
                style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radio-base)',
                  backgroundColor: 'var(--color-fondo)',
                  border: '1px solid var(--color-borde)',
                  fontSize: '0.88rem',
                  color: 'var(--color-texto-secundario)'
                }}
              >
                {motivoNoDisponible || 'No hay franjas disponibles para la fecha seleccionada.'}
              </div>
            ) : (
              <div className="slots-grid">
                {slotsDisponibles.map((hora) => {
                  const [h, m] = hora.split(':').map(Number);
                  const fechaSlot = new Date(fechaSeleccionada);
                  fechaSlot.setHours(h, m, 0, 0);

                  const ahora = new Date();
                  const yaPaso = fechaSlot <= ahora;
                  const estaOcupada = horariosOcupados.includes(hora);
                  const deshabilitado = estaOcupada || yaPaso;
                  const esSeleccionada = hora === horaSeleccionada;

                  let titulo = 'Seleccionar franja';
                  if (yaPaso) titulo = 'Esta hora ya ha pasado';
                  else if (estaOcupada) titulo = 'Franja reservada';

                  return (
                    <button
                      key={hora}
                      type="button"
                      className={`slot-btn tabular-nums ${esSeleccionada ? 'selected' : ''}`}
                      disabled={deshabilitado}
                      onClick={() => setHoraSeleccionada(hora)}
                      title={titulo}
                    >
                      {hora}
                    </button>
                  );
                })}
              </div>
            )}

            {horaSeleccionada && (
              <div className="booking-confirm-bar tabular-nums">
                <div className="booking-confirm-summary">
                  Seleccionado: <strong>{horaSeleccionada} h</strong> &middot; {tipoCita}
                </div>
                <button
                  type="button"
                  className="boton-primario"
                  onClick={handleConfirmarReserva}
                >
                  <CalendarCheck size={17} /> Confirmar cita
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default ReservarCitaPage;
