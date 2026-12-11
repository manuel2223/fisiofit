import React, { useState, useEffect, useMemo } from 'react';
import { Copy, Pencil, Trash2, Plus, Sparkles, Activity, ShieldAlert } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import EjercicioCard from '../components/EjercicioCard';
import {
  ARTICULACIONES_BIOMECANICAS,
  PLANTILLAS_CLINICAS_IA,
  normalizarEsquemaReglas
} from '../utils/repCounterFSM';

function FisioBibliotecaPage() {
  const [biblioteca, setBiblioteca] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [idEditando, setIdEditando] = useState(null);

  // Estados básicos del ejercicio
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [categoria, setCategoria] = useState('');
  const [erroresCampos, setErroresCampos] = useState({});

  // Plantilla rápida seleccionada
  const [plantillaSeleccionada, setPlantillaSeleccionada] = useState('sentadilla_terapeutica');

  // Bloque 1: Regla Motora 3D (Conteo de Repeticiones y ROM)
  const [usarReglaMotora, setUsarReglaMotora] = useState(false);
  const [motoraArticulacion, setMotoraArticulacion] = useState('rodilla_derecha');
  const [motoraReposoMin, setMotoraReposoMin] = useState(155);
  const [motoraReposoMax, setMotoraReposoMax] = useState(180);
  const [motoraObjMin, setMotoraObjMin] = useState(75);
  const [motoraObjMax, setMotoraObjMax] = useState(110);
  const [motoraHoldMs, setMotoraHoldMs] = useState(350);

  // Bloque 2: Reglas Posturales de Seguridad (Compensaciones)
  const [reglasSeguridad, setReglasSeguridad] = useState([]);
  const [segArticulacion, setSegArticulacion] = useState('espalda_derecha');
  const [segMin, setSegMin] = useState(0);
  const [segMax, setSegMax] = useState(35);
  const [segMensaje, setSegMensaje] = useState('Mantén el tronco alineado sin compensar');

  // Filtros del catálogo
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [filtroOrigen, setFiltroOrigen] = useState('todos');

  const fetchCategorias = async () => {
    try {
      const resCat = await api.get('/fisio/categorias');
      setCategorias(resCat.data);
      return resCat.data;
    } catch {
      toast.error('Error al cargar categorías.');
      return [];
    }
  };

  const fetchBiblioteca = async () => {
    try {
      const resBib = await api.get('/fisio/biblioteca');
      setBiblioteca(resBib.data);
    } catch {
      toast.error('Error al cargar la biblioteca.');
    }
  };

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      setCargando(true);
      await fetchBiblioteca();
      const cats = await fetchCategorias();
      if (cats && cats.length > 0) {
        setCategoria(cats[0].id);
      }
      setCargando(false);
    };
    cargarDatosIniciales();
  }, []);

  const totalMios = useMemo(
    () => biblioteca.filter((ej) => ej.editablePorMi).length,
    [biblioteca]
  );

  const ejerciciosFiltrados = useMemo(() => {
    return biblioteca.filter((ej) => {
      const coincideTexto = ej.nombre.toLowerCase().includes(busqueda.toLowerCase());
      const coincideCategoria =
        filtroCategoria === 'todas' ? true : ej.categoriaId === parseInt(filtroCategoria, 10);
      const coincideOrigen =
        filtroOrigen === 'todos'
          ? true
          : filtroOrigen === 'mios'
            ? ej.editablePorMi
            : ej.esOficial;
      return coincideTexto && coincideCategoria && coincideOrigen;
    });
  }, [biblioteca, busqueda, filtroCategoria, filtroOrigen]);

  const limpiarFormulario = () => {
    setIdEditando(null);
    setNombre('');
    setDescripcion('');
    setVideoUrl('');
    setCategoria(categorias.length > 0 ? categorias[0].id : '');
    setErroresCampos({});

    setUsarReglaMotora(false);
    setMotoraArticulacion('rodilla_derecha');
    setMotoraReposoMin(155);
    setMotoraReposoMax(180);
    setMotoraObjMin(75);
    setMotoraObjMax(110);
    setMotoraHoldMs(350);

    setReglasSeguridad([]);
    setSegArticulacion('espalda_derecha');
    setSegMin(0);
    setSegMax(35);
    setSegMensaje('Mantén el tronco alineado sin compensar');
  };

  const aplicarPlantillaClinica = () => {
    const tpl = PLANTILLAS_CLINICAS_IA[plantillaSeleccionada];
    if (!tpl) return;

    if (tpl.reglaMotora) {
      setUsarReglaMotora(true);
      setMotoraArticulacion(tpl.reglaMotora.articulacion);
      setMotoraReposoMin(tpl.reglaMotora.rangoReposo[0]);
      setMotoraReposoMax(tpl.reglaMotora.rangoReposo[1]);
      setMotoraObjMin(tpl.reglaMotora.rangoObjetivo[0]);
      setMotoraObjMax(tpl.reglaMotora.rangoObjetivo[1]);
      setMotoraHoldMs(tpl.reglaMotora.tiempoMantenerMs ?? 350);
    } else {
      setUsarReglaMotora(false);
    }

    setReglasSeguridad(tpl.reglasSeguridad ? [...tpl.reglasSeguridad] : []);
    if (!nombre.trim()) {
      setNombre(tpl.nombre);
    }
    if (!descripcion.trim()) {
      setDescripcion(tpl.descripcionBreve);
    }
    toast.success(`Plantilla "${tpl.nombre}" cargada en el constructor.`);
  };

  const cargarEnEditor = (ejercicio) => {
    setIdEditando(ejercicio.id);
    setNombre(ejercicio.nombre);
    setDescripcion(ejercicio.descripcion || '');
    setVideoUrl(ejercicio.videoUrl || '');
    setCategoria(ejercicio.categoriaId || (categorias[0]?.id ?? ''));

    const normalizado = normalizarEsquemaReglas(ejercicio.reglasPostura);

    if (normalizado.reglaMotora) {
      const m = normalizado.reglaMotora;
      setUsarReglaMotora(true);
      setMotoraArticulacion(m.articulacion || 'rodilla_derecha');
      setMotoraReposoMin(m.rangoReposo?.[0] ?? 155);
      setMotoraReposoMax(m.rangoReposo?.[1] ?? 180);
      setMotoraObjMin(m.rangoObjetivo?.[0] ?? 75);
      setMotoraObjMax(m.rangoObjetivo?.[1] ?? 110);
      setMotoraHoldMs(m.tiempoMantenerMs ?? 350);
    } else {
      setUsarReglaMotora(false);
    }

    setReglasSeguridad(normalizado.reglasSeguridad || []);
    setErroresCampos({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDuplicarOficial = async (ejercicio) => {
    const toastId = toast.loading('Clonando a tu biblioteca personal...');
    try {
      const res = await api.post(`/fisio/biblioteca/${ejercicio.id}/duplicar`, {});
      const copia = res.data.ejercicio;
      toast.success('Copia creada. Ya puedes configurar sus reglas IA 3D.', { id: toastId });
      await fetchBiblioteca();
      setFiltroOrigen('mios');
      cargarEnEditor(copia);
    } catch (err) {
      toast.error(err.response?.data?.msg || 'No se pudo duplicar el ejercicio.', { id: toastId });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar este ejercicio de tu biblioteca personal?')) return;

    const toastId = toast.loading('Borrando...');
    try {
      await api.delete(`/fisio/biblioteca/${id}`);
      toast.success('Ejercicio eliminado de tu biblioteca.', { id: toastId });
      if (idEditando === id) limpiarFormulario();
      await fetchBiblioteca();
    } catch (err) {
      toast.error(err.response?.data?.msg || 'Error al borrar (¿está en uso?).', { id: toastId });
    }
  };

  const addReglaSeguridad = () => {
    const config = ARTICULACIONES_BIOMECANICAS[segArticulacion];
    const min = parseInt(segMin, 10);
    const max = parseInt(segMax, 10);

    if (Number.isNaN(min) || Number.isNaN(max) || min >= max) {
      toast.error('En la regla de seguridad, el mínimo debe ser menor que el máximo.');
      return;
    }

    const nuevaRegla = {
      articulacion: segArticulacion,
      nombreLegible: config.label,
      puntos: config.puntos,
      rangoCorrecto: [min, max],
      mensajeError: segMensaje.trim() || 'Corrige la postura para evitar compensaciones'
    };

    setReglasSeguridad([...reglasSeguridad, nuevaRegla]);
    toast.success('Regla de seguridad postural añadida.');
  };

  const removeReglaSeguridad = (index) => {
    const nuevas = [...reglasSeguridad];
    nuevas.splice(index, 1);
    setReglasSeguridad(nuevas);
  };

  const construirPayloadReglas = () => {
    let reglaMotoraObj = null;
    if (usarReglaMotora) {
      const rMin = parseInt(motoraReposoMin, 10);
      const rMax = parseInt(motoraReposoMax, 10);
      const oMin = parseInt(motoraObjMin, 10);
      const oMax = parseInt(motoraObjMax, 10);

      if ([rMin, rMax, oMin, oMax].some(Number.isNaN) || rMin >= rMax || oMin >= oMax) {
        throw new Error('Revisa los rangos de reposo y objetivo: el mínimo debe ser menor que el máximo.');
      }

      const conf = ARTICULACIONES_BIOMECANICAS[motoraArticulacion];
      reglaMotoraObj = {
        articulacion: motoraArticulacion,
        nombreLegible: conf.label,
        puntos: conf.puntos,
        rangoReposo: [rMin, rMax],
        rangoObjetivo: [oMin, oMax],
        tiempoMantenerMs: Math.max(0, parseInt(motoraHoldMs, 10) || 0),
        permitirEspejo: true
      };
    }

    if (!reglaMotoraObj && reglasSeguridad.length === 0) {
      return null;
    }

    return {
      version: 2,
      reglaMotora: reglaMotoraObj,
      reglasSeguridad
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErroresCampos({});
    const nuevosErrores = {};
    let hayError = false;

    if (!nombre.trim()) {
      nuevosErrores.nombre = true;
      hayError = true;
    }
    if (categoria === '') {
      nuevosErrores.categoria = true;
      hayError = true;
    }

    if (hayError) {
      setErroresCampos(nuevosErrores);
      toast.error('Revisa los campos obligatorios marcados.');
      return;
    }

    let reglasPosturaPayload;
    try {
      reglasPosturaPayload = construirPayloadReglas();
    } catch (validationErr) {
      toast.error(validationErr.message);
      return;
    }

    const toastId = toast.loading('Guardando en tu biblioteca...');
    const datosEjercicio = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      videoUrl: videoUrl.trim() || null,
      categoriaId: Number(categoria),
      reglasPostura: reglasPosturaPayload
    };

    try {
      if (idEditando) {
        await api.put(`/fisio/biblioteca/${idEditando}`, datosEjercicio);
        toast.success('Ejercicio y reglas 3D actualizados.', { id: toastId });
      } else {
        await api.post('/fisio/biblioteca', datosEjercicio);
        toast.success('Ejercicio creado en tu biblioteca personal.', { id: toastId });
      }

      await fetchBiblioteca();
      limpiarFormulario();
    } catch (err) {
      const msg = err.response?.data?.msg || 'Error al guardar.';
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="page-shell-wide">
      <header className="page-header">
        <div>
          <h1>Biblioteca Clínica y Constructor Biomecánico 3D</h1>
          <p className="page-subtitle">
            Explora el catálogo oficial en vídeo HD o duplica y personaliza ejercicios con reglas angulares 3D propias.
          </p>
        </div>
      </header>

      <div className="biblioteca-layout">
        {/* COLUMNA 1: CONSTRUCTOR NO-CODE DE REGLAS DUALES 3D */}
        <div className="tarjeta form-biblioteca">
          <h3>{idEditando ? 'Personalizar Mi Ejercicio' : 'Crear Ejercicio Propio'}</h3>
          <p className="nota-biblioteca">
            Configura las reglas en grados anatómicos 3D reales (invariantes al giro de cámara) o carga una plantilla clínica en un clic.
          </p>

          {/* CAJA DE PLANTILLAS CLÍNICAS EN 1 CLIC */}
          <div className="caja-plantillas-ia">
            <div className="plantillas-titulo">
              <Sparkles size={16} /> Plantillas Biomecánicas 3D Rápidas
            </div>
            <div className="plantillas-controles">
              <select
                value={plantillaSeleccionada}
                onChange={(e) => setPlantillaSeleccionada(e.target.value)}
              >
                {Object.entries(PLANTILLAS_CLINICAS_IA).map(([key, tpl]) => (
                  <option key={key} value={key}>
                    {tpl.nombre}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-aplicar-plantilla"
                onClick={aplicarPlantillaClinica}
              >
                Cargar Plantilla
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grupo">
              <label>Nombre del Ejercicio</label>
              <input
                type="text"
                value={nombre}
                className={erroresCampos.nombre ? 'input-error' : ''}
                onChange={(e) => {
                  setNombre(e.target.value);
                  if (erroresCampos.nombre) setErroresCampos({ ...erroresCampos, nombre: false });
                }}
              />
            </div>

            <div className="form-grupo">
              <label>Categoría</label>
              <select
                value={categoria}
                className={erroresCampos.categoria ? 'input-error' : ''}
                onChange={(e) => {
                  setCategoria(e.target.value);
                  if (erroresCampos.categoria) {
                    setErroresCampos({ ...erroresCampos, categoria: false });
                  }
                }}
              >
                <option value="" disabled>
                  -- Selecciona una --
                </option>
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grupo">
              <label>Indicaciones para el paciente (Opcional)</label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Ej: Baja con control en 2 segundos manteniendo talones apoyados..."
              />
            </div>

            <div className="form-grupo">
              <label>URL Vídeo o GIF Demostrativo (Opcional)</label>
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <hr style={{ margin: '1.35rem 0', borderTop: '1px solid var(--color-borde)' }} />

            {/* BLOQUE 1: ARTICULACIÓN MOTORA (CONTEO DE REPETICIONES Y ROM) */}
            <div className="bloque-ia-dual motora">
              <div className="cabecera-ia-dual">
                <label className="check-activar-motora">
                  <input
                    type="checkbox"
                    checked={usarReglaMotora}
                    onChange={(e) => setUsarReglaMotora(e.target.checked)}
                  />
                  <Activity size={17} />
                  <span>1. Articulación Motora (Contar Repeticiones y ROM)</span>
                </label>
              </div>

              {usarReglaMotora && (
                <div className="cuerpo-ia-dual">
                  <div className="form-grupo">
                    <label>Articulación principal del movimiento</label>
                    <select
                      value={motoraArticulacion}
                      onChange={(e) => setMotoraArticulacion(e.target.value)}
                    >
                      {Object.entries(ARTICULACIONES_BIOMECANICAS).map(([key, item]) => (
                        <option key={key} value={key}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    <small className="ayuda-mini">
                      Detecta automáticamente el lado más visible si el ejercicio es simétrico.
                    </small>
                  </div>

                  <div className="subcaja-rango">
                    <span className="etiqueta-rango">Posición Inicial / Reposo (º)</span>
                    <div className="grupo-horizontal-bib">
                      <div>
                        <label>Mínº</label>
                        <input
                          type="number"
                          value={motoraReposoMin}
                          onChange={(e) => setMotoraReposoMin(e.target.value)}
                        />
                      </div>
                      <div>
                        <label>Máxº</label>
                        <input
                          type="number"
                          value={motoraReposoMax}
                          onChange={(e) => setMotoraReposoMax(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="subcaja-rango">
                    <span className="etiqueta-rango">Posición Objetivo / Pico (º)</span>
                    <div className="grupo-horizontal-bib">
                      <div>
                        <label>Mínº</label>
                        <input
                          type="number"
                          value={motoraObjMin}
                          onChange={(e) => setMotoraObjMin(e.target.value)}
                        />
                      </div>
                      <div>
                        <label>Máxº</label>
                        <input
                          type="number"
                          value={motoraObjMax}
                          onChange={(e) => setMotoraObjMax(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="form-grupo" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                    <label>Mantenimiento isométrico en objetivo (ms)</label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={motoraHoldMs}
                      onChange={(e) => setMotoraHoldMs(e.target.value)}
                    />
                    <small className="ayuda-mini">
                      Ej: 350 ms evita rebotes rápidos; 2000 ms exige pausa isométrica de 2 segundos.
                    </small>
                  </div>
                </div>
              )}
            </div>

            {/* BLOQUE 2: REGLAS POSTURALES DE SEGURIDAD */}
            <div className="bloque-ia-dual seguridad">
              <div className="titulo-seguridad">
                <ShieldAlert size={17} />
                <span>2. Reglas de Seguridad Postural (Evitar Compensaciones)</span>
              </div>
              <p className="ayuda-mini" style={{ marginBottom: '0.75rem' }}>
                Articulaciones que deben permanecer estables durante todo el ejercicio (ej. espalda recta). Si se incumplen, la repetición cuenta como compensada.
              </p>

              <div className="form-grupo">
                <label>Articulación a vigilar</label>
                <select
                  value={segArticulacion}
                  onChange={(e) => setSegArticulacion(e.target.value)}
                >
                  {Object.entries(ARTICULACIONES_BIOMECANICAS).map(([key, item]) => (
                    <option key={key} value={key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grupo-horizontal-bib">
                <div className="form-grupo">
                  <label>Mínimo permitido (º)</label>
                  <input
                    type="number"
                    value={segMin}
                    onChange={(e) => setSegMin(e.target.value)}
                  />
                </div>
                <div className="form-grupo">
                  <label>Máximo permitido (º)</label>
                  <input
                    type="number"
                    value={segMax}
                    onChange={(e) => setSegMax(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grupo">
                <label>Aviso correctivo en pantalla</label>
                <input
                  type="text"
                  value={segMensaje}
                  onChange={(e) => setSegMensaje(e.target.value)}
                  placeholder="Ej: No inclines el tronco hacia delante"
                />
              </div>

              <button type="button" onClick={addReglaSeguridad} className="boton-add-regla">
                <Plus size={17} /> Añadir Regla de Seguridad
              </button>

              {reglasSeguridad.length > 0 && (
                <ul className="lista-reglas-agregadas">
                  {reglasSeguridad.map((regla, index) => (
                    <li key={index}>
                      <div className="info-regla">
                        <strong>{regla.nombreLegible || regla.articulacion}</strong>
                        <span className="tabular-nums">
                          Rango seguro: {regla.rangoCorrecto?.[0]}º – {regla.rangoCorrecto?.[1]}º
                        </span>
                        <small>&ldquo;{regla.mensajeError}&rdquo;</small>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeReglaSeguridad(index)}
                        className="boton-borrar-mini"
                      >
                        &times;
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <hr style={{ margin: '1.35rem 0', borderTop: '1px solid var(--color-borde)' }} />

            <button type="submit" className="boton-primario">
              {idEditando ? 'Guardar Cambios en Mi Copia' : 'Guardar en Mi Biblioteca'}
            </button>

            {idEditando && (
              <button
                type="button"
                className="boton-secundario"
                onClick={limpiarFormulario}
                style={{ marginTop: '0.75rem', width: '100%' }}
              >
                Cancelar Edición
              </button>
            )}
          </form>
        </div>

        {/* COLUMNA 2: EXPLORADOR DEL CATÁLOGO OFICIAL + MIS EJERCICIOS */}
        <div className="tarjeta lista-biblioteca">
          <div className="bib-header-row">
            <h3 style={{ margin: 0 }}>Catálogo ({ejerciciosFiltrados.length})</h3>
            <div className="filtros-origen">
              <button
                type="button"
                className={filtroOrigen === 'todos' ? 'activo' : ''}
                onClick={() => setFiltroOrigen('todos')}
              >
                Todos ({biblioteca.length})
              </button>
              <button
                type="button"
                className={filtroOrigen === 'mios' ? 'activo' : ''}
                onClick={() => setFiltroOrigen('mios')}
              >
                Mis Ejercicios ({totalMios})
              </button>
              <button
                type="button"
                className={filtroOrigen === 'oficiales' ? 'activo' : ''}
                onClick={() => setFiltroOrigen('oficiales')}
              >
                Oficiales ({biblioteca.length - totalMios})
              </button>
            </div>
          </div>

          <div className="barra-busqueda-bib">
            <input
              type="search"
              placeholder="Buscar ejercicio por nombre..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <select
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
            >
              <option value="todas">Todas las categorías</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nombre}
                </option>
              ))}
            </select>
          </div>

          {cargando ? (
            <p style={{ textAlign: 'center', padding: '2rem' }}>Cargando biblioteca...</p>
          ) : (
            <div className="contenedor-catalogo">
              <div className="catalogo-grid">
                {ejerciciosFiltrados.map((ej) => (
                  <EjercicioCard key={ej.id} ejercicio={ej}>
                    {ej.editablePorMi ? (
                      <div style={{ display: 'flex', gap: '5px', width: '100%' }}>
                        <button
                          type="button"
                          onClick={() => cargarEnEditor(ej)}
                          className="boton-editar"
                          style={{ flex: 1, fontSize: '0.75rem', padding: '5px' }}
                        >
                          <Pencil size={13} /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ej.id)}
                          className="boton-borrar"
                          style={{ fontSize: '0.75rem', padding: '5px 8px' }}
                          title="Eliminar de mi biblioteca"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDuplicarOficial(ej)}
                        className="boton-duplicar"
                        title="Crea tu copia personalizable con reglas IA"
                      >
                        <Copy size={13} /> Duplicar y personalizar
                      </button>
                    )}
                  </EjercicioCard>
                ))}
                {ejerciciosFiltrados.length === 0 && (
                  <p
                    style={{
                      gridColumn: '1 / -1',
                      textAlign: 'center',
                      color: 'var(--color-texto-secundario)',
                      padding: '2rem'
                    }}
                  >
                    No se encontraron ejercicios con esos filtros.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default FisioBibliotecaPage;
