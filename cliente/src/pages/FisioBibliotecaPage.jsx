import React, { useState, useEffect, useMemo } from 'react';
import { Copy, Pencil, Trash2, Plus } from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import './FisioBibliotecaPage.css';
import EjercicioCard from '../components/EjercicioCard';

const ARTICULACIONES_DISPONIBLES = {
  rodilla_derecha: {
    label: 'Pierna Derecha (Rodilla)',
    puntos: ['right_hip', 'right_knee', 'right_ankle']
  },
  rodilla_izquierda: {
    label: 'Pierna Izquierda (Rodilla)',
    puntos: ['left_hip', 'left_knee', 'left_ankle']
  },
  codo_derecho: {
    label: 'Brazo Derecho (Codo)',
    puntos: ['right_shoulder', 'right_elbow', 'right_wrist']
  },
  codo_izquierdo: {
    label: 'Brazo Izquierdo (Codo)',
    puntos: ['left_shoulder', 'left_elbow', 'left_wrist']
  },
  hombro_derecho: {
    label: 'Hombro Derecho (Axila)',
    puntos: ['right_hip', 'right_shoulder', 'right_elbow']
  },
  hombro_izquierdo: {
    label: 'Hombro Izquierdo (Axila)',
    puntos: ['left_hip', 'left_shoulder', 'left_elbow']
  },
  espalda_derecha: {
    label: 'Espalda (Inclinación Lateral Der)',
    puntos: ['right_shoulder', 'right_hip']
  },
  espalda_izquierda: {
    label: 'Espalda (Inclinación Lateral Izq)',
    puntos: ['left_shoulder', 'left_hip']
  }
};

function FisioBibliotecaPage() {
  const [biblioteca, setBiblioteca] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [idEditando, setIdEditando] = useState(null);

  // Estados del formulario
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [categoria, setCategoria] = useState('');
  const [reglas, setReglas] = useState([]);
  const [erroresCampos, setErroresCampos] = useState({});

  // Constructor de reglas IA
  const [nuevaReglaArticulacion, setNuevaReglaArticulacion] = useState('rodilla_derecha');
  const [nuevaReglaMin, setNuevaReglaMin] = useState(70);
  const [nuevaReglaMax, setNuevaReglaMax] = useState(110);
  const [nuevaReglaMensaje, setNuevaReglaMensaje] = useState('Corrige la postura');

  // Filtros del catálogo
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('todas');
  const [filtroOrigen, setFiltroOrigen] = useState('todos'); // todos | mios | oficiales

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
    setReglas([]);
    setErroresCampos({});
    setNuevaReglaArticulacion('rodilla_derecha');
    setNuevaReglaMin(70);
    setNuevaReglaMax(110);
    setNuevaReglaMensaje('Corrige la postura');
  };

  const cargarEnEditor = (ejercicio) => {
    setIdEditando(ejercicio.id);
    setNombre(ejercicio.nombre);
    setDescripcion(ejercicio.descripcion || '');
    setVideoUrl(ejercicio.videoUrl || '');
    setCategoria(ejercicio.categoriaId || (categorias[0]?.id ?? ''));

    if (Array.isArray(ejercicio.reglasPostura)) {
      setReglas(ejercicio.reglasPostura);
    } else {
      setReglas([]);
    }

    setErroresCampos({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDuplicarOficial = async (ejercicio) => {
    const toastId = toast.loading('Clonando a tu biblioteca personal...');
    try {
      const res = await api.post(`/fisio/biblioteca/${ejercicio.id}/duplicar`, {});
      const copia = res.data.ejercicio;
      toast.success('Copia creada. Ya puedes personalizar sus reglas IA en el formulario.', {
        id: toastId
      });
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

  const addRegla = () => {
    const config = ARTICULACIONES_DISPONIBLES[nuevaReglaArticulacion];
    const min = parseInt(nuevaReglaMin, 10);
    const max = parseInt(nuevaReglaMax, 10);

    if (Number.isNaN(min) || Number.isNaN(max) || min >= max) {
      toast.error('El ángulo mínimo debe ser menor que el ángulo máximo.');
      return;
    }

    const nuevaRegla = {
      articulacion: nuevaReglaArticulacion,
      nombreLegible: config.label,
      puntos: config.puntos,
      rangoCorrecto: [min, max],
      mensajeError: nuevaReglaMensaje.trim() || 'Corrige la postura'
    };

    setReglas([...reglas, nuevaRegla]);
    toast.success('Regla biomecánica añadida');
  };

  const removeRegla = (index) => {
    const nuevas = [...reglas];
    nuevas.splice(index, 1);
    setReglas(nuevas);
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

    const toastId = toast.loading('Guardando en tu biblioteca...');
    const datosEjercicio = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      videoUrl: videoUrl.trim() || null,
      categoriaId: Number(categoria),
      reglasPostura: reglas.length > 0 ? reglas : null
    };

    try {
      if (idEditando) {
        await api.put(`/fisio/biblioteca/${idEditando}`, datosEjercicio);
        toast.success('Ejercicio personalizado actualizado.', { id: toastId });
      } else {
        await api.post('/fisio/biblioteca', datosEjercicio);
        toast.success('Ejercicio añadido a tu biblioteca personal.', { id: toastId });
      }

      await fetchBiblioteca();
      limpiarFormulario();
    } catch (err) {
      const msg = err.response?.data?.msg || 'Error al guardar.';
      toast.error(msg, { id: toastId });
    }
  };

  return (
    <div className="biblioteca-container">
      <h2>Biblioteca Clínica de Ejercicios</h2>

      <div className="biblioteca-layout">
        {/* COLUMNA 1: EDITOR DE BIBLIOTECA PRIVADA DEL FISIOTERAPEUTA */}
        <div className="tarjeta form-biblioteca">
          <h3>{idEditando ? 'Personalizar Mi Ejercicio' : 'Crear Ejercicio Propio'}</h3>
          <p className="nota-biblioteca">
            Los cambios aquí se guardan en tu biblioteca personal sin alterar el Catálogo Oficial de tus compañeros.
          </p>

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
              <label>Descripción / Indicaciones (Opcional)</label>
              <textarea
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </div>

            <div className="form-grupo">
              <label>URL Vídeo o GIF (Opcional)</label>
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <hr style={{ margin: '1.5rem 0', borderTop: '1px solid var(--color-borde)' }} />

            <h4>Reglas de Corrección IA (Opcional)</h4>

            <div className="constructor-reglas-box">
              <div className="form-grupo">
                <label>Articulación a vigilar</label>
                <select
                  value={nuevaReglaArticulacion}
                  onChange={(e) => setNuevaReglaArticulacion(e.target.value)}
                >
                  {Object.keys(ARTICULACIONES_DISPONIBLES).map((key) => (
                    <option key={key} value={key}>
                      {ARTICULACIONES_DISPONIBLES[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grupo-horizontal-bib">
                <div className="form-grupo">
                  <label>Mínimo (º)</label>
                  <input
                    type="number"
                    value={nuevaReglaMin}
                    onChange={(e) => setNuevaReglaMin(e.target.value)}
                  />
                </div>
                <div className="form-grupo">
                  <label>Máximo (º)</label>
                  <input
                    type="number"
                    value={nuevaReglaMax}
                    onChange={(e) => setNuevaReglaMax(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grupo">
                <label>Mensaje de corrección para el paciente</label>
                <input
                  type="text"
                  value={nuevaReglaMensaje}
                  onChange={(e) => setNuevaReglaMensaje(e.target.value)}
                  placeholder="Ej: Mantén la rodilla alineada"
                />
              </div>

              <button type="button" onClick={addRegla} className="boton-add-regla">
                <Plus size={18} /> Añadir Regla Biomecánica
              </button>
            </div>

            {reglas.length > 0 && (
              <ul className="lista-reglas-agregadas">
                {reglas.map((regla, index) => (
                  <li key={index}>
                    <div className="info-regla">
                      <strong>{regla.nombreLegible || regla.articulacion}</strong>
                      <span className="tabular-nums">
                        {regla.rangoCorrecto?.[0]}º – {regla.rangoCorrecto?.[1]}º
                      </span>
                      <small>&ldquo;{regla.mensajeError}&rdquo;</small>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRegla(index)}
                      className="boton-borrar-mini"
                    >
                      &times;
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <hr style={{ margin: '1.5rem 0', borderTop: '1px solid var(--color-borde)' }} />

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
                  <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--color-texto-secundario)', padding: '2rem' }}>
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
