import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Calendar from 'react-calendar';
import api from '../api';
import toast from 'react-hot-toast';
import 'react-calendar/dist/Calendar.css';
import './ReservarCitaPage.css';

const TIPOS_CITA = [
  'Valoración Inicial',
  'Masaje Deportivo',
  'Masaje Relajante',
  'Rehabilitación',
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

  // Cargar lista de fisioterapeutas activos
  useEffect(() => {
    api
      .get('/auth/fisioterapeutas')
      .then((res) => {
        setListaFisios(res.data);
        if (res.data.length > 0) {
          setFisioSeleccionado(res.data[0].id);
        }
      })
      .catch((err) => console.error('Error cargando fisioterapeutas', err));
  }, []);

  // Cargar días activos reales y bloqueos próximos del fisioterapeuta elegido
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

  // Deshabilitar dinámicamente en el calendario los días que el profesional NO trabaja o tiene vacaciones completas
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
      // Cualquier solapamiento de un bloqueo de día completo con [00:00:00, 23:59:59.999] inhabilita ese día
      // (evita perder el último día cuando MySQL DATETIME trunca los 999 ms a 23:59:59.000)
      return bIni < finTile && bFin > inicioTile;
    });
  };

  // Cargar disponibilidad horaria del día seleccionado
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
        toast.error('No se pudo cargar el horario disponible.');
      })
      .finally(() => setCargandoHoras(false));
  }, [fechaSeleccionada, fisioSeleccionado]);

  const handleConfirmarReserva = async () => {
    if (!horaSeleccionada) {
      toast.error('Por favor, selecciona una hora.');
      return;
    }

    const toastId = toast.loading('Reservando cita...');
    const fechaFormatoAPI = formatearFechaISO(fechaSeleccionada);

    try {
      await api.post('/citas/reservar', {
        fisioId: Number(fisioSeleccionado),
        fecha: fechaFormatoAPI,
        hora: horaSeleccionada,
        tipo: tipoCita,
        motivo
      });

      toast.success('¡Cita reservada con éxito!', { id: toastId });
      navigate('/mi-cuenta');
    } catch (error) {
      const msg = error.response?.data?.msg || 'Error al reservar la cita.';
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="container-reserva">
      <h2>Reserva tu Cita</h2>

      <div className="reserva-layout">
        <div className="calendario-container">
          <div className="form-grupo" style={{ marginBottom: '1.5rem' }}>
            <label style={{ fontWeight: 'bold', marginBottom: '0.5rem', display: 'block' }}>
              Elige Profesional:
            </label>
            <select
              value={fisioSeleccionado}
              onChange={(e) => setFisioSeleccionado(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 'var(--radio-base)',
                border: '1px solid var(--color-borde)',
                fontSize: '0.96rem'
              }}
            >
              {listaFisios.map((fisio) => (
                <option key={fisio.id} value={fisio.id}>
                  {fisio.nombre}
                  {fisio.especialidad ? ` — ${fisio.especialidad}` : ''}
                </option>
              ))}
            </select>
          </div>

          <Calendar
            onChange={setFechaSeleccionada}
            value={fechaSeleccionada}
            minDate={new Date()}
            tileDisabled={deshabilitarDiaCalendario}
          />
        </div>

        <div className="horas-container tarjeta">
          <h3>Detalles de la Cita</h3>
          <p className="fecha-texto">
            {fechaSeleccionada.toLocaleDateString('es-ES', { dateStyle: 'long' })}
          </p>

          <div className="form-reserva-extra">
            <div className="form-grupo">
              <label>Tipo de Sesión:</label>
              <select value={tipoCita} onChange={(e) => setTipoCita(e.target.value)}>
                {TIPOS_CITA.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grupo">
              <label>Motivo / Notas Clínicas (Opcional):</label>
              <textarea
                rows="3"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ej: Molestia lumbar al agacharme desde hace una semana..."
              />
            </div>
          </div>

          <h3>Horas Disponibles</h3>

          {cargandoHoras ? (
            <p style={{ padding: '1.5rem 0', color: 'var(--color-texto-secundario)' }}>
              Consultando huecos libres...
            </p>
          ) : slotsDisponibles.length === 0 ? (
            <div className="estado-vacio" style={{ padding: '1.5rem 0', color: 'var(--color-texto-secundario)' }}>
              <p>{motivoNoDisponible || 'No hay horas disponibles para este día.'}</p>
            </div>
          ) : (
            <div className="horas-grid">
              {slotsDisponibles.map((hora) => {
                const [h, m] = hora.split(':').map(Number);
                const fechaSlot = new Date(fechaSeleccionada);
                fechaSlot.setHours(h, m, 0, 0);

                const ahora = new Date();
                const yaPaso = fechaSlot <= ahora;
                const estaOcupada = horariosOcupados.includes(hora);
                const deshabilitado = estaOcupada || yaPaso;
                const esSeleccionada = hora === horaSeleccionada;

                let titulo = '';
                if (yaPaso) titulo = 'Esta hora ya ha pasado';
                else if (estaOcupada) titulo = 'Franja ya ocupada';

                return (
                  <button
                    key={hora}
                    type="button"
                    className={`hora-boton tabular-nums ${esSeleccionada ? 'seleccionada' : ''}`}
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
            <button
              type="button"
              className="boton-primario tabular-nums"
              style={{ width: '100%', marginTop: '2rem' }}
              onClick={handleConfirmarReserva}
            >
              Confirmar Cita ({horaSeleccionada})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ReservarCitaPage;
