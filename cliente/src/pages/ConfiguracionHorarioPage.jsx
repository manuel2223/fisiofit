import React, { useState, useEffect, useCallback } from 'react';
import { CalendarOff, Trash2 } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function ConfiguracionHorarioPage() {
  const [horario, setHorario] = useState(
    DIAS.map((nombre, index) => ({
      diaSemana: index,
      nombreDia: nombre,
      horaInicio: '09:00',
      horaFin: '20:00',
      activo: index !== 0 && index !== 6,
      tieneDescanso: true,
      horaInicioDescanso: '14:00',
      horaFinDescanso: '16:00'
    }))
  );

  // Bloqueos puntuales / Vacaciones
  const [bloqueos, setBloqueos] = useState([]);
  const [fechaInicioBloqueo, setFechaInicioBloqueo] = useState('');
  const [fechaFinBloqueo, setFechaFinBloqueo] = useState('');
  const [motivoBloqueo, setMotivoBloqueo] = useState('');

  const [cargando, setCargando] = useState(true);

  const cargarTodo = useCallback(async () => {
    try {
      const [resHorario, resBloqueos] = await Promise.all([
        api.get('/fisio/horario'),
        api.get('/fisio/bloqueos')
      ]);

      if (resHorario.data.length > 0) {
        setHorario((prev) =>
          prev.map((d) => {
            const guardado = resHorario.data.find((g) => g.diaSemana === d.diaSemana);
            return guardado
              ? {
                  ...d,
                  ...guardado,
                  tieneDescanso: guardado.tieneDescanso ?? false,
                  horaInicioDescanso: guardado.horaInicioDescanso || '14:00',
                  horaFinDescanso: guardado.horaFinDescanso || '16:00'
                }
              : d;
          })
        );
      }

      setBloqueos(resBloqueos.data || []);
    } catch (err) {
      console.error(err);
      toast.error('Error al cargar la configuración de agenda.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  const handleChange = (index, campo, valor) => {
    const nuevo = [...horario];
    nuevo[index][campo] = valor;
    setHorario(nuevo);
  };

  const guardarHorario = async () => {
    const toastId = toast.loading('Guardando jornada semanal...');
    try {
      await api.post('/fisio/horario', { dias: horario });
      toast.success('Horario semanal actualizado.', { id: toastId });
    } catch {
      toast.error('Error al guardar el horario.', { id: toastId });
    }
  };

  const handleCrearBloqueo = async (e) => {
    e.preventDefault();
    if (!fechaInicioBloqueo || !fechaFinBloqueo || !motivoBloqueo.trim()) {
      toast.error('Indica fecha de inicio, fecha de fin y motivo de la ausencia.');
      return;
    }

    const toastId = toast.loading('Registrando bloqueo en agenda...');
    try {
      await api.post('/fisio/bloqueos', {
        fechaInicio: fechaInicioBloqueo,
        fechaFin: fechaFinBloqueo,
        motivo: motivoBloqueo.trim(),
        todoElDia: true
      });
      toast.success('Ausencia añadida. Esos días ya no admitirán citas nuevas.', { id: toastId });
      setFechaInicioBloqueo('');
      setFechaFinBloqueo('');
      setMotivoBloqueo('');
      await cargarTodo();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo guardar el bloqueo.', { id: toastId });
    }
  };

  const handleEliminarBloqueo = async (id) => {
    const toastId = toast.loading('Eliminando bloqueo...');
    try {
      await api.delete(`/fisio/bloqueos/${id}`);
      toast.success('Bloqueo eliminado.', { id: toastId });
      await cargarTodo();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo eliminar.', { id: toastId });
    }
  };

  if (cargando) {
    return (
      <div className="page-shell-narrow" aria-busy="true">
        <div className="skeleton-block" style={{ height: '380px' }} />
      </div>
    );
  }

  return (
    <div className="page-shell-narrow">
      <header className="page-header">
        <div>
          <h1>Configuración de Agenda y Ausencias</h1>
          <p className="page-subtitle">
            Define tu jornada semanal recurrente (incluyendo fines de semana si abres consulta) y
            registra vacaciones o bloqueos puntuales.
          </p>
        </div>
      </header>

      {/* TARJETA 1: HORARIO SEMANAL RECURRENTE */}
      <div className="tarjeta horario-card" style={{ marginBottom: '2rem' }}>
        <h3 className="titulo-seccion-horario">Jornada Laboral Semanal</h3>

        {horario.map((dia, index) => (
          <div
            key={dia.diaSemana}
            className={`fila-dia-compleja ${dia.activo ? 'activo' : 'inactivo'}`}
          >
            <div className="dia-header">
              <div className="nombre-dia">{dia.nombreDia}</div>
              <label className="switch-label">
                <input
                  type="checkbox"
                  checked={dia.activo}
                  onChange={(e) => handleChange(index, 'activo', e.target.checked)}
                />
                <span className="estado-texto">{dia.activo ? 'Abierto' : 'Cerrado'}</span>
              </label>
            </div>

            {dia.activo && (
              <div className="controles-hora">
                <div className="bloque-hora">
                  <span className="label-mini">Jornada:</span>
                  <input
                    type="time"
                    value={dia.horaInicio}
                    onChange={(e) => handleChange(index, 'horaInicio', e.target.value)}
                  />
                  <span> a </span>
                  <input
                    type="time"
                    value={dia.horaFin}
                    onChange={(e) => handleChange(index, 'horaFin', e.target.value)}
                  />
                </div>

                <div className="bloque-descanso">
                  <label className="switch-descanso">
                    <input
                      type="checkbox"
                      checked={dia.tieneDescanso}
                      onChange={(e) => handleChange(index, 'tieneDescanso', e.target.checked)}
                    />
                    Descanso intermedio
                  </label>

                  {dia.tieneDescanso && (
                    <div className="inputs-descanso">
                      <input
                        type="time"
                        value={dia.horaInicioDescanso}
                        onChange={(e) => handleChange(index, 'horaInicioDescanso', e.target.value)}
                      />
                      <span> a </span>
                      <input
                        type="time"
                        value={dia.horaFinDescanso}
                        onChange={(e) => handleChange(index, 'horaFinDescanso', e.target.value)}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        <div className="footer-horario">
          <button type="button" className="boton-primario" onClick={guardarHorario}>
            Guardar Jornada Semanal
          </button>
        </div>
      </div>

      {/* TARJETA 2: VACACIONES, CONGRESOS Y AUSENCIAS PUNTUALES */}
      <div className="tarjeta horario-card">
        <h3 className="titulo-seccion-horario">
          <CalendarOff size={20} /> Vacaciones y Ausencias Programadas
        </h3>
        <p className="subtitulo-bloqueos">
          Bloquea días concretos o rangos de vacaciones sin alterar tu horario habitual. También verás aquí los festivos generales de la clínica.
        </p>

        <form onSubmit={handleCrearBloqueo} className="form-bloqueos">
          <div className="campo-bloqueo">
            <label htmlFor="bloq-desde">Desde</label>
            <input
              id="bloq-desde"
              type="date"
              value={fechaInicioBloqueo}
              onChange={(e) => {
                setFechaInicioBloqueo(e.target.value);
                if (!fechaFinBloqueo) setFechaFinBloqueo(e.target.value);
              }}
            />
          </div>
          <div className="campo-bloqueo">
            <label htmlFor="bloq-hasta">Hasta (inclusive)</label>
            <input
              id="bloq-hasta"
              type="date"
              min={fechaInicioBloqueo}
              value={fechaFinBloqueo}
              onChange={(e) => setFechaFinBloqueo(e.target.value)}
            />
          </div>
          <div className="campo-bloqueo motivo">
            <label htmlFor="bloq-motivo">Motivo</label>
            <input
              id="bloq-motivo"
              type="text"
              placeholder="Ej: Vacaciones, Formación..."
              value={motivoBloqueo}
              onChange={(e) => setMotivoBloqueo(e.target.value)}
            />
          </div>
          <button type="submit" className="boton-primario btn-add-bloqueo">
            Bloquear Fechas
          </button>
        </form>

        <ul className="lista-bloqueos">
          {bloqueos.length === 0 ? (
            <li className="bloqueo-vacio">No hay vacaciones ni festivos programados.</li>
          ) : (
            bloqueos.map((b) => (
              <li key={b.id} className="item-bloqueo">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <strong>{b.motivo}</strong>
                    <span className={`tag-bloqueo ${b.esGlobalClinica ? 'global' : 'propio'}`}>
                      {b.esGlobalClinica ? 'Festivo Clínica' : 'Mi Ausencia'}
                    </span>
                  </div>
                  <span className="fechas-bloqueo tabular-nums">
                    {new Date(b.fechaInicio).toLocaleDateString('es-ES')} &mdash;{' '}
                    {new Date(b.fechaFin).toLocaleDateString('es-ES')}
                  </span>
                </div>

                {!b.esGlobalClinica && (
                  <button
                    type="button"
                    className="btn-borrar-bloqueo"
                    onClick={() => handleEliminarBloqueo(b.id)}
                    title="Eliminar ausencia"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}

export default ConfiguracionHorarioPage;
