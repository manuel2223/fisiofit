import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Stethoscope,
  BookOpen,
  ShieldCheck,
  CalendarOff,
  UserPlus,
  RefreshCw,
  Copy,
  Trash2,
  Pencil,
  CheckCircle2,
  XCircle,
  AlertTriangle
} from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import EjercicioCard from '../components/EjercicioCard';

const TABS_ADMIN_VALIDAS = new Set(['equipo', 'pacientes', 'catalogo', 'festivos', 'auditoria']);

function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabUrl = searchParams.get('tab');
  const tabActiva = TABS_ADMIN_VALIDAS.has(tabUrl) ? tabUrl : 'equipo';
  const setTabActiva = useCallback(
    (nuevaTab) => {
      setSearchParams({ tab: nuevaTab }, { replace: true });
    },
    [setSearchParams]
  );
  const [cargando, setCargando] = useState(true);

  // Datos generales del panel
  const [kpis, setKpis] = useState(null);
  const [fisioterapeutas, setFisioterapeutas] = useState([]);
  const [pacientes, setPacientes] = useState([]);

  // Formulario alta de Fisioterapeuta
  const [nombreFisio, setNombreFisio] = useState('');
  const [emailFisio, setEmailFisio] = useState('');
  const [numColegiado, setNumColegiado] = useState('');
  const [especialidad, setEspecialidad] = useState('Fisioterapia Deportiva y Rehabilitación');
  const [passwordFisio, setPasswordFisio] = useState('');

  // Filtros y asignación en Cartera de Pacientes
  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const [fisioDestinoPorPaciente, setFisioDestinoPorPaciente] = useState({});
  const [reemplazarPorPaciente, setReemplazarPorPaciente] = useState({});

  // Catálogo Oficial y Categorías
  const [catalogo, setCatalogo] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [busquedaCatalogo, setBusquedaCatalogo] = useState('');
  const [filtroCatOficial, setFiltroCatOficial] = useState('todas');
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [idEditandoOficial, setIdEditandoOficial] = useState(null);
  const [ejNombre, setEjNombre] = useState('');
  const [ejDescripcion, setEjDescripcion] = useState('');
  const [ejVideoUrl, setEjVideoUrl] = useState('');
  const [ejCategoriaId, setEjCategoriaId] = useState('');

  // Visor Auditoría RGPD
  const [auditLogs, setAuditLogs] = useState([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [filtroRolLog, setFiltroRolLog] = useState('');
  const [filtroAccionLog, setFiltroAccionLog] = useState('');
  const [cargandoLogs, setCargandoLogs] = useState(false);

  // Festivos Globales de Clínica
  const [festivosClinica, setFestivosClinica] = useState([]);
  const [festivoDesde, setFestivoDesde] = useState('');
  const [festivoHasta, setFestivoHasta] = useState('');
  const [festivoMotivo, setFestivoMotivo] = useState('');

  const cargarDashboard = useCallback(async () => {
    try {
      const [resDash, resCat, resOficial, resFestivos] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/fisio/categorias'),
        api.get('/admin/catalogo'),
        api.get('/admin/bloqueos')
      ]);

      setKpis(resDash.data.kpis);
      setFisioterapeutas(resDash.data.fisioterapeutas || []);
      setPacientes(resDash.data.pacientes || []);
      setCategorias(resCat.data || []);
      setCatalogo(resOficial.data || []);
      setFestivosClinica(resFestivos.data || []);

      if (resCat.data?.length > 0) {
        setEjCategoriaId((prev) => prev || resCat.data[0].id);
      }
    } catch (error) {
      toast.error(error.response?.data?.msg || 'Error al cargar el panel de administración.');
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarAuditoria = useCallback(async () => {
    setCargandoLogs(true);
    try {
      const params = new URLSearchParams({ limit: '80' });
      if (filtroRolLog) params.set('actorRol', filtroRolLog);
      if (filtroAccionLog.trim()) params.set('accion', filtroAccionLog.trim());

      const res = await api.get(`/admin/audit-logs?${params.toString()}`);
      setAuditLogs(res.data.logs || []);
      setTotalLogs(res.data.total || 0);
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudieron cargar los registros RGPD.');
    } finally {
      setCargandoLogs(false);
    }
  }, [filtroRolLog, filtroAccionLog]);

  useEffect(() => {
    cargarDashboard();
  }, [cargarDashboard]);

  useEffect(() => {
    if (tabActiva === 'auditoria') {
      cargarAuditoria();
    }
  }, [tabActiva, cargarAuditoria]);

  // === ACCIONES EQUIPO DE FISIOTERAPEUTAS ===
  const handleCrearFisio = async (e) => {
    e.preventDefault();
    if (!nombreFisio.trim() || !emailFisio.trim() || !numColegiado.trim() || passwordFisio.length < 8) {
      toast.error('Completa nombre, email, nº de colegiado y una contraseña de al menos 8 caracteres.');
      return;
    }

    const toastId = toast.loading('Dando de alta al fisioterapeuta...');
    try {
      await api.post('/admin/fisioterapeutas', {
        nombre: nombreFisio.trim(),
        email: emailFisio.trim(),
        numColegiado: numColegiado.trim(),
        especialidad: especialidad.trim(),
        password: passwordFisio
      });

      toast.success('Fisioterapeuta creado con su agenda base L-V activa.', { id: toastId });
      setNombreFisio('');
      setEmailFisio('');
      setNumColegiado('');
      setPasswordFisio('');
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'Error al crear fisioterapeuta.', { id: toastId });
    }
  };

  const handleToggleActivoUsuario = async (usuario) => {
    const nuevoEstado = !usuario.activo;
    const toastId = toast.loading(nuevoEstado ? 'Reactivando cuenta...' : 'Desactivando cuenta...');
    try {
      await api.patch(`/admin/usuarios/${usuario.id}`, { activo: nuevoEstado });
      toast.success(
        nuevoEstado
          ? `Cuenta de ${usuario.nombre} reactivada.`
          : `Cuenta de ${usuario.nombre} desactivada y sesiones revocadas.`,
        { id: toastId }
      );
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo cambiar el estado.', { id: toastId });
    }
  };

  // === ACCIONES CARTERA DE PACIENTES ===
  const fisiosActivos = useMemo(
    () => fisioterapeutas.filter((f) => f.activo),
    [fisioterapeutas]
  );

  const pacientesFiltrados = useMemo(() => {
    const q = busquedaPaciente.trim().toLowerCase();
    if (!q) return pacientes;
    return pacientes.filter(
      (p) => p.nombre.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
    );
  }, [pacientes, busquedaPaciente]);

  const handleAsignarPaciente = async (pacienteId) => {
    const fisioId = fisioDestinoPorPaciente[pacienteId] || fisiosActivos[0]?.id;
    if (!fisioId) {
      toast.error('No hay fisioterapeutas activos disponibles.');
      return;
    }

    const reemplazar = Boolean(reemplazarPorPaciente[pacienteId]);
    const toastId = toast.loading('Actualizando cartera...');
    try {
      await api.post('/admin/asignaciones', {
        pacienteId,
        fisioterapeutaId: Number(fisioId),
        reemplazarAnteriores: reemplazar
      });
      toast.success('Asignación guardada correctamente.', { id: toastId });
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo asignar.', { id: toastId });
    }
  };

  const handleDesvincular = async (pacienteId, fisioterapeutaId) => {
    const toastId = toast.loading('Retirando vínculo...');
    try {
      await api.delete(`/admin/asignaciones/${pacienteId}/${fisioterapeutaId}`);
      toast.success('Vínculo desactivado.', { id: toastId });
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo desvincular.', { id: toastId });
    }
  };

  // === ACCIONES CATÁLOGO OFICIAL Y CATEGORÍAS ===
  const catalogoFiltrado = useMemo(() => {
    return catalogo.filter((ej) => {
      const okTexto = ej.nombre.toLowerCase().includes(busquedaCatalogo.toLowerCase());
      const okCat =
        filtroCatOficial === 'todas' ? true : ej.categoriaId === Number(filtroCatOficial);
      return okTexto && okCat;
    });
  }, [catalogo, busquedaCatalogo, filtroCatOficial]);

  const handleCrearCategoria = async (e) => {
    e.preventDefault();
    if (!nuevaCategoria.trim()) return;
    const toastId = toast.loading('Creando categoría...');
    try {
      await api.post('/admin/categorias', { nombre: nuevaCategoria.trim() });
      setNuevaCategoria('');
      toast.success('Categoría añadida al catálogo.', { id: toastId });
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'Error al crear categoría.', { id: toastId });
    }
  };

  const handleBorrarCategoria = async (id) => {
    const toastId = toast.loading('Eliminando categoría...');
    try {
      await api.delete(`/admin/categorias/${id}`);
      toast.success('Categoría eliminada.', { id: toastId });
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se puede borrar la categoría.', { id: toastId });
    }
  };

  const limpiarFormOficial = () => {
    setIdEditandoOficial(null);
    setEjNombre('');
    setEjDescripcion('');
    setEjVideoUrl('');
    if (categorias.length > 0) setEjCategoriaId(categorias[0].id);
  };

  const handleGuardarEjercicioOficial = async (e) => {
    e.preventDefault();
    if (!ejNombre.trim() || !ejCategoriaId) {
      toast.error('Indica al menos el nombre y la categoría del ejercicio oficial.');
      return;
    }

    const payload = {
      nombre: ejNombre.trim(),
      descripcion: ejDescripcion.trim() || null,
      videoUrl: ejVideoUrl.trim() || null,
      categoriaId: Number(ejCategoriaId)
    };

    const toastId = toast.loading(idEditandoOficial ? 'Actualizando ejercicio...' : 'Creando ejercicio oficial...');
    try {
      if (idEditandoOficial) {
        await api.put(`/admin/catalogo/${idEditandoOficial}`, payload);
        toast.success('Ejercicio oficial actualizado.', { id: toastId });
      } else {
        await api.post('/admin/catalogo', payload);
        toast.success('Ejercicio añadido al Catálogo Oficial.', { id: toastId });
      }
      limpiarFormOficial();
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'Error al guardar ejercicio.', { id: toastId });
    }
  };

  const handleEditarOficial = (ej) => {
    setIdEditandoOficial(ej.id);
    setEjNombre(ej.nombre);
    setEjDescripcion(ej.descripcion || '');
    setEjVideoUrl(ej.videoUrl || '');
    setEjCategoriaId(ej.categoriaId || (categorias[0]?.id ?? ''));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEliminarOficial = async (id) => {
    if (!window.confirm('¿Eliminar este ejercicio del Catálogo Oficial de la clínica?')) return;
    const toastId = toast.loading('Eliminando ejercicio oficial...');
    try {
      await api.delete(`/admin/catalogo/${id}`);
      toast.success('Ejercicio oficial eliminado.', { id: toastId });
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo eliminar.', { id: toastId });
    }
  };

  const handleCrearFestivo = async (e) => {
    e.preventDefault();
    if (!festivoDesde || !festivoHasta || !festivoMotivo.trim()) {
      toast.error('Completa inicio, fin y motivo del festivo de clínica.');
      return;
    }
    const toastId = toast.loading('Registrando festivo global...');
    try {
      await api.post('/admin/bloqueos', {
        fechaInicio: festivoDesde,
        fechaFin: festivoHasta,
        motivo: festivoMotivo.trim(),
        todoElDia: true
      });
      toast.success('Festivo global registrado para toda la clínica.', { id: toastId });
      setFestivoDesde('');
      setFestivoHasta('');
      setFestivoMotivo('');
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo registrar el festivo.', { id: toastId });
    }
  };

  const handleBorrarFestivo = async (id) => {
    const toastId = toast.loading('Eliminando festivo...');
    try {
      await api.delete(`/admin/bloqueos/${id}`);
      toast.success('Festivo eliminado.', { id: toastId });
      await cargarDashboard();
    } catch (error) {
      toast.error(error.response?.data?.msg || 'No se pudo eliminar.', { id: toastId });
    }
  };

  if (cargando) {
    return (
      <div className="page-shell-wide" aria-busy="true">
        <div className="skeleton-block" style={{ height: '110px', marginBottom: '1.5rem' }} />
        <div className="skeleton-block" style={{ height: '380px' }} />
      </div>
    );
  }

  return (
    <div className="page-shell-wide">
      <header className="page-header">
        <div>
          <h1>Administración y Gobierno Clínico</h1>
          <p className="page-subtitle">
            Gestión de personal sanitario colegiado, cartera de pacientes, catálogo oficial MP4 y
            auditoría RGPD.
          </p>
        </div>
      </header>

      {/* Lámina Unificada de Indicadores Globales */}
      {kpis && (
        <section
          className="metrics-ledger tabular-nums"
          aria-label="Indicadores globales de la clínica"
        >
          <div className="metric-cell">
            <span className="metric-label">Fisioterapeutas Activos</span>
            <div className="metric-value">{kpis.fisiosActivos}</div>
            <span className="metric-foot">Plantilla colegiada</span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Pacientes Activos</span>
            <div className="metric-value">{kpis.pacientesActivos}</div>
            <span className="metric-foot">Con consentimiento RGPD</span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Citas Hoy (Clínica)</span>
            <div className="metric-value">{kpis.citasHoy}</div>
            <span className="metric-foot">En todas las agendas</span>
          </div>
          <div className="metric-cell">
            <span className="metric-label">Catálogo Oficial</span>
            <div className="metric-value">{kpis.ejerciciosOficiales}</div>
            <span>
              <span className="mint-pill">Vídeos 720p ES</span>
            </span>
          </div>
          <div className={`metric-cell ${kpis.alertasDolorPendientes > 0 ? 'alert-tint' : ''}`}>
            <span className="metric-label">Alertas EVA &ge; 7</span>
            <div
              className={`metric-value ${kpis.alertasDolorPendientes > 0 ? 'texto-peligro' : ''}`}
            >
              {kpis.alertasDolorPendientes}
            </div>
            <span className="metric-foot">Pendientes en clínica</span>
          </div>
        </section>
      )}

      {/* Navegación por Pestañas */}
      <div className="admin-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'equipo'}
          className={`admin-tab ${tabActiva === 'equipo' ? 'activa' : ''}`}
          onClick={() => setTabActiva('equipo')}
        >
          <Stethoscope size={18} />
          Equipo Fisioterapeutas ({fisioterapeutas.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'pacientes'}
          className={`admin-tab ${tabActiva === 'pacientes' ? 'activa' : ''}`}
          onClick={() => setTabActiva('pacientes')}
        >
          <Users size={18} />
          Cartera de Pacientes ({pacientes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'catalogo'}
          className={`admin-tab ${tabActiva === 'catalogo' ? 'activa' : ''}`}
          onClick={() => setTabActiva('catalogo')}
        >
          <BookOpen size={18} />
          Catálogo Oficial ({catalogo.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'festivos'}
          className={`admin-tab ${tabActiva === 'festivos' ? 'activa' : ''}`}
          onClick={() => setTabActiva('festivos')}
        >
          <CalendarOff size={18} />
          Festivos Clínica ({festivosClinica.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tabActiva === 'auditoria'}
          className={`admin-tab ${tabActiva === 'auditoria' ? 'activa' : ''}`}
          onClick={() => setTabActiva('auditoria')}
        >
          <ShieldCheck size={18} />
          Auditoría RGPD
        </button>
      </div>

      {/* PESTAÑA 1: EQUIPO DE FISIOTERAPEUTAS */}
      {tabActiva === 'equipo' && (
        <div className="admin-grid-2col">
          <div className="tarjeta">
            <h3>
              <UserPlus size={20} /> Alta de Nuevo Fisioterapeuta
            </h3>
            <p className="texto-ayuda">
              Crea una credencial profesional verificada y configura automáticamente su jornada inicial L–V (09:00–20:00).
            </p>
            <form onSubmit={handleCrearFisio} className="admin-form">
              <div className="form-grupo">
                <label htmlFor="fisio-nombre">Nombre y Apellidos</label>
                <input
                  id="fisio-nombre"
                  type="text"
                  value={nombreFisio}
                  onChange={(e) => setNombreFisio(e.target.value)}
                  placeholder="Ej: Dra. Elena Martín"
                />
              </div>
              <div className="form-grupo">
                <label htmlFor="fisio-email">Email Corporativo</label>
                <input
                  id="fisio-email"
                  type="email"
                  value={emailFisio}
                  onChange={(e) => setEmailFisio(e.target.value)}
                  placeholder="elena.martin@fisiofit.com"
                />
              </div>
              <div className="admin-row-2">
                <div className="form-grupo">
                  <label htmlFor="fisio-col">Nº de Colegiado</label>
                  <input
                    id="fisio-col"
                    type="text"
                    value={numColegiado}
                    onChange={(e) => setNumColegiado(e.target.value)}
                    placeholder="COL-CA-2910"
                  />
                </div>
                <div className="form-grupo">
                  <label htmlFor="fisio-esp">Especialidad</label>
                  <input
                    id="fisio-esp"
                    type="text"
                    value={especialidad}
                    onChange={(e) => setEspecialidad(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-grupo">
                <label htmlFor="fisio-pass">Contraseña Inicial (mín. 8 caracteres)</label>
                <input
                  id="fisio-pass"
                  type="password"
                  value={passwordFisio}
                  onChange={(e) => setPasswordFisio(e.target.value)}
                  placeholder="El profesional podrá cambiarla en Mi Cuenta"
                />
              </div>
              <button type="submit" className="boton-primario" style={{ width: '100%' }}>
                Dar de Alta Profesional
              </button>
            </form>
          </div>

          <div className="tarjeta">
            <h3>Plantilla Sanitaria</h3>
            <div className="tabla-responsive">
              <table className="admin-tabla">
                <thead>
                  <tr>
                    <th>Profesional</th>
                    <th>Colegiado / Especialidad</th>
                    <th>Pacientes</th>
                    <th>Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {fisioterapeutas.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.nombre}</strong>
                        <div className="subtexto-celda">{f.email}</div>
                      </td>
                      <td>
                        <span className="badge-neutro tabular-nums">{f.numColegiado || 'Sin nº'}</span>
                        <div className="subtexto-celda">{f.especialidad || 'General'}</div>
                      </td>
                      <td className="tabular-nums">
                        <strong>{f.totalPacientesAsignados}</strong>
                      </td>
                      <td>
                        {f.activo ? (
                          <span className="estado-pill activo">
                            <CheckCircle2 size={14} /> Activo
                          </span>
                        ) : (
                          <span className="estado-pill inactivo">
                            <XCircle size={14} /> Baja
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={f.activo ? 'btn-tabla-peligro' : 'btn-tabla-accion'}
                          onClick={() => handleToggleActivoUsuario(f)}
                        >
                          {f.activo ? 'Dar de baja' : 'Reactivar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {fisioterapeutas.length === 0 && (
                    <tr>
                      <td colSpan="5" className="celda-vacia">
                        No hay fisioterapeutas registrados todavía.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: CARTERA Y ASIGNACIÓN DE PACIENTES */}
      {tabActiva === 'pacientes' && (
        <div className="tarjeta">
          <div className="admin-toolbar">
            <h3>Asignación de Cartera Clínica</h3>
            <input
              type="search"
              className="admin-buscador"
              placeholder="Buscar paciente por nombre o email..."
              value={busquedaPaciente}
              onChange={(e) => setBusquedaPaciente(e.target.value)}
            />
          </div>

          <div className="tabla-responsive">
            <table className="admin-tabla">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Consentimiento RGPD</th>
                  <th>Fisioterapeutas Asignados</th>
                  <th>Vincular / Reasignar</th>
                  <th>Cuenta</th>
                </tr>
              </thead>
              <tbody>
                {pacientesFiltrados.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.nombre}</strong>
                      <div className="subtexto-celda">{p.email}</div>
                    </td>
                    <td className="tabular-nums">
                      {p.consentimientoRgpdAt ? (
                        <span className="estado-pill activo">
                          Firmado {new Date(p.consentimientoRgpdAt).toLocaleDateString('es-ES')}
                        </span>
                      ) : (
                        <span className="badge-neutro">Cuenta previa</span>
                      )}
                    </td>
                    <td>
                      <div className="chips-fisios">
                        {p.fisioterapeutas.length === 0 ? (
                          <span className="subtexto-celda">Sin fisioterapeuta asignado</span>
                        ) : (
                          p.fisioterapeutas.map((f) => (
                            <span key={f.id} className="chip-fisio">
                              {f.nombre}
                              <button
                                type="button"
                                title="Desvincular"
                                onClick={() => handleDesvincular(p.id, f.id)}
                              >
                                &times;
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="asignar-inline">
                        <select
                          value={fisioDestinoPorPaciente[p.id] || fisiosActivos[0]?.id || ''}
                          onChange={(e) =>
                            setFisioDestinoPorPaciente({
                              ...fisioDestinoPorPaciente,
                              [p.id]: e.target.value
                            })
                          }
                        >
                          {fisiosActivos.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.nombre}
                            </option>
                          ))}
                        </select>
                        <label className="check-reemplazar" title="Sustituye vínculos anteriores">
                          <input
                            type="checkbox"
                            checked={Boolean(reemplazarPorPaciente[p.id])}
                            onChange={(e) =>
                              setReemplazarPorPaciente({
                                ...reemplazarPorPaciente,
                                [p.id]: e.target.checked
                              })
                            }
                          />
                          Reemplazar
                        </label>
                        <button
                          type="button"
                          className="btn-tabla-accion"
                          onClick={() => handleAsignarPaciente(p.id)}
                        >
                          Asignar
                        </button>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={p.activo ? 'btn-tabla-peligro' : 'btn-tabla-accion'}
                        onClick={() => handleToggleActivoUsuario(p)}
                      >
                        {p.activo ? 'Desactivar' : 'Reactivar'}
                      </button>
                    </td>
                  </tr>
                ))}
                {pacientesFiltrados.length === 0 && (
                  <tr>
                    <td colSpan="5" className="celda-vacia">
                      No se encontraron pacientes con ese criterio.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: CATÁLOGO OFICIAL Y CATEGORÍAS */}
      {tabActiva === 'catalogo' && (
        <div className="admin-grid-2col">
          <div>
            <div className="tarjeta" style={{ marginBottom: '1.5rem' }}>
              <h3>Categorías Clínicas Globales</h3>
              <form onSubmit={handleCrearCategoria} className="form-inline-admin">
                <input
                  type="text"
                  value={nuevaCategoria}
                  onChange={(e) => setNuevaCategoria(e.target.value)}
                  placeholder="Nueva categoría (ej. Suelo Pélvico)..."
                />
                <button type="submit" className="boton-primario">
                  Añadir
                </button>
              </form>
              <div className="chips-fisios" style={{ marginTop: '1rem' }}>
                {categorias.map((c) => (
                  <span key={c.id} className="chip-fisio">
                    {c.nombre}
                    <button
                      type="button"
                      title="Eliminar categoría si está vacía"
                      onClick={() => handleBorrarCategoria(c.id)}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="tarjeta">
              <h3>{idEditandoOficial ? 'Editar Ejercicio Oficial' : 'Nuevo Ejercicio Oficial'}</h3>
              <p className="texto-ayuda">
                Los ejercicios oficiales están disponibles como base de lectura para todos los fisioterapeutas de la clínica.
              </p>
              <form onSubmit={handleGuardarEjercicioOficial} className="admin-form">
                <div className="form-grupo">
                  <label>Nombre</label>
                  <input
                    type="text"
                    value={ejNombre}
                    onChange={(e) => setEjNombre(e.target.value)}
                  />
                </div>
                <div className="form-grupo">
                  <label>Categoría</label>
                  <select
                    value={ejCategoriaId}
                    onChange={(e) => setEjCategoriaId(e.target.value)}
                  >
                    {categorias.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-grupo">
                  <label>Descripción Clínica</label>
                  <textarea
                    rows="3"
                    value={ejDescripcion}
                    onChange={(e) => setEjDescripcion(e.target.value)}
                  />
                </div>
                <div className="form-grupo">
                  <label>URL Vídeo / GIF Demostrativo</label>
                  <input
                    type="url"
                    value={ejVideoUrl}
                    onChange={(e) => setEjVideoUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <button type="submit" className="boton-primario" style={{ width: '100%' }}>
                  {idEditandoOficial ? 'Guardar Cambios Oficiales' : 'Publicar en Catálogo Oficial'}
                </button>
                {idEditandoOficial && (
                  <button
                    type="button"
                    className="boton-secundario"
                    style={{ width: '100%', marginTop: '0.6rem' }}
                    onClick={limpiarFormOficial}
                  >
                    Cancelar Edición
                  </button>
                )}
              </form>
            </div>
          </div>

          <div className="tarjeta">
            <div className="admin-toolbar">
              <h3>Ejercicios Oficiales ({catalogoFiltrado.length})</h3>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="search"
                  className="admin-buscador"
                  placeholder="Filtrar nombre..."
                  value={busquedaCatalogo}
                  onChange={(e) => setBusquedaCatalogo(e.target.value)}
                />
                <select
                  className="admin-select-filtro"
                  value={filtroCatOficial}
                  onChange={(e) => setFiltroCatOficial(e.target.value)}
                >
                  <option value="todas">Todas</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="admin-catalogo-scroll">
              <div className="admin-catalogo-grid">
                {catalogoFiltrado.map((ej) => (
                  <EjercicioCard key={ej.id} ejercicio={{ ...ej, esOficial: true }}>
                    <button
                      type="button"
                      className="boton-editar"
                      onClick={() => handleEditarOficial(ej)}
                      title="Editar oficial"
                    >
                      <Pencil size={14} /> Editar
                    </button>
                    <button
                      type="button"
                      className="boton-borrar"
                      onClick={() => handleEliminarOficial(ej.id)}
                      title="Borrar oficial"
                    >
                      <Trash2 size={14} />
                    </button>
                  </EjercicioCard>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA FESTIVOS GLOBALES DE CLÍNICA */}
      {tabActiva === 'festivos' && (
        <div className="admin-grid-2col">
          <div className="tarjeta">
            <h3>
              <CalendarOff size={20} /> Registrar Cierre o Festivo Global
            </h3>
            <p className="texto-ayuda">
              Bloquea automáticamente la reserva de citas para todos los fisioterapeutas de la clínica en las fechas indicadas.
            </p>
            <form onSubmit={handleCrearFestivo} className="admin-form">
              <div className="admin-row-2">
                <div className="form-grupo">
                  <label>Desde</label>
                  <input
                    type="date"
                    value={festivoDesde}
                    onChange={(e) => {
                      setFestivoDesde(e.target.value);
                      if (!festivoHasta) setFestivoHasta(e.target.value);
                    }}
                  />
                </div>
                <div className="form-grupo">
                  <label>Hasta (inclusive)</label>
                  <input
                    type="date"
                    min={festivoDesde}
                    value={festivoHasta}
                    onChange={(e) => setFestivoHasta(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-grupo">
                <label>Motivo del cierre / festivo</label>
                <input
                  type="text"
                  value={festivoMotivo}
                  onChange={(e) => setFestivoMotivo(e.target.value)}
                  placeholder="Ej: Día de Andalucía, Cierre Navidad..."
                />
              </div>
              <button type="submit" className="boton-primario" style={{ width: '100%' }}>
                Guardar Festivo Global
              </button>
            </form>
          </div>

          <div className="tarjeta">
            <h3>Festivos Programados</h3>
            <div className="tabla-responsive">
              <table className="admin-tabla">
                <thead>
                  <tr>
                    <th>Motivo</th>
                    <th>Rango de Fechas</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {festivosClinica.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.motivo}</strong>
                      </td>
                      <td className="tabular-nums">
                        {new Date(f.fechaInicio).toLocaleDateString('es-ES')} &mdash;{' '}
                        {new Date(f.fechaFin).toLocaleDateString('es-ES')}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-tabla-peligro"
                          onClick={() => handleBorrarFestivo(f.id)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {festivosClinica.length === 0 && (
                    <tr>
                      <td colSpan="3" className="celda-vacia">
                        No hay festivos globales configurados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 4: VISOR DE AUDITORÍA RGPD */}
      {tabActiva === 'auditoria' && (
        <div className="tarjeta">
          <div className="admin-toolbar">
            <div>
              <h3>Registro Inmutable de Auditoría (Art. 9 RGPD)</h3>
              <p className="subtexto-celda">
                Trazabilidad de accesos a historias clínicas, inicios de sesión, alertas EVA y acciones administrativas ({totalLogs} eventos).
              </p>
            </div>

            <div className="auditoria-filtros">
              <select
                className="admin-select-filtro"
                value={filtroRolLog}
                onChange={(e) => setFiltroRolLog(e.target.value)}
              >
                <option value="">Todos los roles</option>
                <option value="admin">Administrador</option>
                <option value="fisioterapeuta">Fisioterapeuta</option>
                <option value="paciente">Paciente</option>
              </select>

              <input
                type="search"
                className="admin-buscador"
                placeholder="Filtrar acción (ej. VIEW_PATIENT)..."
                value={filtroAccionLog}
                onChange={(e) => setFiltroAccionLog(e.target.value)}
              />

              <button type="button" className="boton-secundario" onClick={cargarAuditoria}>
                <RefreshCw size={16} /> Actualizar
              </button>
            </div>
          </div>

          <div className="tabla-responsive">
            <table className="admin-tabla">
              <thead>
                <tr>
                  <th>Fecha y Hora</th>
                  <th>Actor</th>
                  <th>Acción Auditada</th>
                  <th>Entidad</th>
                  <th>Detalles / IP</th>
                </tr>
              </thead>
              <tbody>
                {cargandoLogs ? (
                  <tr>
                    <td colSpan="5" className="celda-vacia">
                      Consultando registros de auditoría...
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => {
                    const esCritico =
                      log.accion.includes('ALERT') ||
                      log.accion.includes('SECURITY') ||
                      log.accion.includes('FAILED') ||
                      log.accion.includes('DEACTIVATE');

                    return (
                      <tr key={log.id}>
                        <td className="tabular-nums">
                          {new Date(log.createdAt).toLocaleDateString('es-ES')}{' '}
                          <span className="subtexto-celda">
                            {new Date(log.createdAt).toLocaleTimeString('es-ES')}
                          </span>
                        </td>
                        <td>
                          {log.actor ? (
                            <>
                              <strong>{log.actor.nombre}</strong>
                              <div className="subtexto-celda">{log.actorRol || log.actor.rol}</div>
                            </>
                          ) : (
                            <span className="subtexto-celda">Anónimo / Sistema</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge-accion ${esCritico ? 'critica' : ''}`}>
                            {esCritico && <AlertTriangle size={13} />} {log.accion}
                          </span>
                        </td>
                        <td className="tabular-nums">
                          {log.entidad} {log.entidadId ? `#${log.entidadId}` : ''}
                        </td>
                        <td>
                          <code className="audit-json">
                            {log.detalles ? JSON.stringify(log.detalles) : '-'}
                          </code>
                          {log.ip && <div className="subtexto-celda">IP: {log.ip}</div>}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;
