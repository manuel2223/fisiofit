import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Camera,
  Upload,
  Maximize2,
  Minimize2,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  ArrowLeft
} from 'lucide-react';
import api from '../api';
import toast from 'react-hot-toast';
import {
  PoseEngineAdapter,
  PERFILES_RENDIMIENTO_IA,
  CONEXIONES_TORSO_EXTREMIDADES
} from '../utils/poseEngine';
import { PoseOneEuroSmoother } from '../utils/oneEuroFilter';
import { calculateAngle2D } from '../utils/poseUtils';
import { BiomechanicalSessionEngine, normalizarEsquemaReglas } from '../utils/repCounterFSM';
import '../styles/entrenamiento-hud.css';

function EjercicioEntrenamientoPage() {
  const { ejercicioId } = useParams();
  const navigate = useNavigate();

  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const smootherRef = useRef(null);
  const fsmRef = useRef(null);
  const loopRef = useRef(null);
  const uploadedUrlRef = useRef(null);

  const [cargando, setCargando] = useState(true);
  const [mensajeCarga, setMensajeCarga] = useState('Cargando pauta clínica...');
  const [ejercicio, setEjercicio] = useState(null);
  const [tieneReglaMotora, setTieneReglaMotora] = useState(false);

  const [mode, setMode] = useState('select'); // select | webcam | upload
  const [esPantallaCompleta, setEsPantallaCompleta] = useState(false);
  const [perfilRendimiento, setPerfilRendimiento] = useState('alto');
  const [metricasMotor, setMetricasMotor] = useState({ fps: 0, latenciaMs: 0, delegate: '' });

  const [feedback, setFeedback] = useState('Selecciona cómo deseas realizar el ejercicio');
  const [esCorrectoVisual, setEsCorrectoVisual] = useState(true);
  const [estadoSesion, setEstadoSesion] = useState({
    fase: 'CALIBRANDO',
    serieActual: 1,
    seriesObjetivo: 3,
    seriesCompletadas: 0,
    repsEnSerieActual: 0,
    repeticionesObjetivo: 10,
    repeticionesValidas: 0,
    repeticionesIncorrectas: 0,
    anguloActual: null,
    anguloMinAlcanzado: null,
    anguloMaxAlcanzado: null,
    precisionPosturalPct: null,
    descansoRestanteSegs: 0
  });

  // Modal de cierre con escala clínica EVA (0-10)
  const [mostrarModal, setMostrarModal] = useState(false);
  const [dificultad, setDificultad] = useState('Normal');
  const [dolorEva, setDolorEva] = useState(0);
  const [comentarios, setComentarios] = useState('');

  const obtenerMetaEva = (valor) => {
    if (valor === 0) {
      return {
        nivel: 'leve',
        etiqueta: 'Sin dolor',
        ayuda: 'Ejecución cómoda sin molestia articular.'
      };
    }
    if (valor <= 3) {
      return {
        nivel: 'leve',
        etiqueta: 'Molestia leve',
        ayuda: 'Sensación leve y esperable dentro del rango terapéutico.'
      };
    }
    if (valor <= 6) {
      return {
        nivel: 'moderado',
        etiqueta: 'Dolor moderado',
        ayuda: 'Quedará reflejado en tu evolución para valorar ajuste de carga.'
      };
    }
    return {
      nivel: 'alto',
      etiqueta: 'Dolor intenso · Alerta clínica',
      ayuda: 'Se enviará un aviso prioritario a tu fisioterapeuta para revisar tu pauta.'
    };
  };

  const metaEvaActual = obtenerMetaEva(dolorEva);

  useEffect(() => {
    const onFullscreenChange = () => {
      setEsPantallaCompleta(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    let cancelado = false;

    const setupEngine = async () => {
      try {
        setMensajeCarga('Cargando ejercicio y reglas biomecánicas...');
        const res = await api.get(`/rutinas/ejercicio/${ejercicioId}`);
        if (cancelado) return;

        const ejData = res.data;
        setEjercicio(ejData);

        const esquema = normalizarEsquemaReglas(ejData.reglasPostura);
        setTieneReglaMotora(Boolean(esquema.reglaMotora));

        smootherRef.current = new PoseOneEuroSmoother();
        fsmRef.current = new BiomechanicalSessionEngine({
          reglasPostura: ejData.reglasPostura,
          seriesObjetivo: ejData.series || 3,
          repeticionesObjetivo: ejData.repeticiones || 10,
          descansoSegundos: ejData.descansoSegundos ?? 30
        });

        setEstadoSesion((prev) => ({
          ...prev,
          seriesObjetivo: ejData.series || 3,
          repeticionesObjetivo: ejData.repeticiones || 10
        }));

        setMensajeCarga('Iniciando motor biomecánico 3D (WebAssembly Full)...');
        const poseEngine = new PoseEngineAdapter('alto');
        const delegate = await poseEngine.init();
        if (cancelado) {
          poseEngine.dispose();
          return;
        }

        engineRef.current = poseEngine;
        setMetricasMotor((prev) => ({ ...prev, delegate }));
        setCargando(false);
      } catch (err) {
        console.error(err);
        setMensajeCarga(err.response?.data?.msg || `Error al inicializar IA: ${err.message}`);
      }
    };

    setupEngine();

    const videoEl = videoRef.current;
    return () => {
      cancelado = true;
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
      if (engineRef.current) engineRef.current.dispose();
      if (videoEl && videoEl.srcObject) {
        videoEl.srcObject.getTracks().forEach((track) => track.stop());
      }
      if (uploadedUrlRef.current) {
        URL.revokeObjectURL(uploadedUrlRef.current);
      }
    };
  }, [ejercicioId]);

  const handleCambioPerfil = async (nuevoId) => {
    setPerfilRendimiento(nuevoId);
    if (!engineRef.current) return;
    const toastId = toast.loading('Ajustando modelo neuronal 3D...');
    try {
      const nuevoDelegate = await engineRef.current.setPerfil(nuevoId);
      if (nuevoDelegate) {
        setMetricasMotor((prev) => ({ ...prev, delegate: nuevoDelegate }));
      }
      smootherRef.current?.reset();
      toast.success(
        nuevoId === 'alto'
          ? 'Modo Precisión 3D (Modelo Full) activado'
          : 'Modo Ligero (Modelo Lite) activado',
        { id: toastId }
      );
    } catch {
      toast.error('No se pudo cambiar el modelo IA.', { id: toastId });
    }
  };

  const drawSymmetricVerticalCone = (ctx, center, maxDeg) => {
    const radius = 78;
    const baseVertical = -Math.PI / 2;
    const deltaRad = (maxDeg * Math.PI) / 180;
    const angleLeft = baseVertical - deltaRad;
    const angleRight = baseVertical + deltaRad;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.arc(center.x, center.y, radius, angleLeft, angleRight, false);
    ctx.fillStyle = 'rgba(255, 215, 0, 0.16)';
    ctx.fill();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);

    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x + Math.cos(angleLeft) * radius, center.y + Math.sin(angleLeft) * radius);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x + Math.cos(angleRight) * radius, center.y + Math.sin(angleRight) * radius);
    ctx.stroke();
    ctx.restore();
  };

  const draw3DTargetHalo = (ctx, center, enRangoGuia) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(center.x, center.y, 34, 0, 2 * Math.PI);
    ctx.fillStyle = enRangoGuia ? 'rgba(34, 197, 94, 0.22)' : 'rgba(250, 204, 21, 0.18)';
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = enRangoGuia ? '#22C55E' : '#FACC15';
    ctx.setLineDash(enRangoGuia ? [] : [6, 5]);
    ctx.stroke();
    ctx.restore();
  };
  const togglePantallaCompleta = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      toast.error('Tu navegador no permitió activar pantalla completa.');
    }
  };

  const drawArcGuide = (ctx, center, baseAngle, range, isClockwise) => {
    const radius = 85;
    const [minDeg, maxDeg] = range;

    let angle1;
    let angle2;
    if (isClockwise) {
      angle1 = baseAngle + (minDeg * Math.PI) / 180;
      angle2 = baseAngle + (maxDeg * Math.PI) / 180;
    } else {
      angle1 = baseAngle - (minDeg * Math.PI) / 180;
      angle2 = baseAngle - (maxDeg * Math.PI) / 180;
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.arc(center.x, center.y, radius, angle1, angle2, !isClockwise);
    ctx.fillStyle = 'rgba(255, 215, 0, 0.22)';
    ctx.fill();

    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);

    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x + Math.cos(angle1) * radius, center.y + Math.sin(angle1) * radius);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x + Math.cos(angle2) * radius, center.y + Math.sin(angle2) * radius);
    ctx.stroke();
    ctx.restore();
  };

  const drawCanvas = useCallback((keypoints, snapshotFsm) => {
    if (!canvasRef.current || !videoRef.current) return;
    const canvasEl = canvasRef.current;
    const videoEl = videoRef.current;

    const rect = canvasEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (canvasEl.width !== w || canvasEl.height !== h) {
        canvasEl.width = w;
        canvasEl.height = h;
      }
    }

    const ctx = canvasEl.getContext('2d');
    const canvasWidth = canvasEl.width;
    const canvasHeight = canvasEl.height;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const videoWidth = videoEl.videoWidth;
    const videoHeight = videoEl.videoHeight;
    if (!videoWidth || !videoHeight || keypoints.length === 0) return;

    const videoRatio = videoWidth / videoHeight;
    const canvasRatio = canvasWidth / canvasHeight;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;

    if (videoRatio > canvasRatio) {
      scale = canvasWidth / videoWidth;
      offsetY = (canvasHeight - videoHeight * scale) / 2;
    } else {
      scale = canvasHeight / videoHeight;
      offsetX = (canvasWidth - videoWidth * scale) / 2;
    }

    const toCanvasCoords = (kp) => ({
      x: kp.x * scale + offsetX,
      y: kp.y * scale + offsetY
    });

    const kpMap = new Map(keypoints.map((k) => [k.name, k]));
    const colorEstado = snapshotFsm.esCorrecto ? '#22C55E' : '#EF4444';

    // Esqueleto anatómico sutil
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    for (const [n1, n2] of CONEXIONES_TORSO_EXTREMIDADES) {
      const p1 = kpMap.get(n1);
      const p2 = kpMap.get(n2);
      if (p1 && p2 && p1.score > 0.45 && p2.score > 0.45) {
        const c1 = toCanvasCoords(p1);
        const c2 = toCanvasCoords(p2);
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.stroke();
      }
    }

    // Articulaciones activas y abanico de rango objetivo
    for (const guia of snapshotFsm.guiasDibujo || []) {
      const [p1Name, p2Name, p3Name] = guia.nombresActivos;
      const kp1 = kpMap.get(p1Name);
      const kp2 = kpMap.get(p2Name);

      if (kp1 && kp2) {
        const c1 = toCanvasCoords(kp1);
        const c2 = toCanvasCoords(kp2);

        if (p3Name === 'vertical') {
          if (guia.rangoObjetivo[0] === 0) {
            drawSymmetricVerticalCone(ctx, c2, guia.rangoObjetivo[1]);
          } else {
            drawArcGuide(ctx, c2, -Math.PI / 2, guia.rangoObjetivo, true);
          }
          ctx.lineWidth = 5;
          ctx.strokeStyle = guia.cumple ? '#22C55E' : '#EF4444';
          ctx.beginPath();
          ctx.moveTo(c1.x, c1.y);
          ctx.lineTo(c2.x, c2.y);
          ctx.stroke();
        } else {
          const kp3 = kpMap.get(p3Name);
          if (kp3) {
            const c3 = toCanvasCoords(kp3);
            const angulo2DPantalla = calculateAngle2D(c1, c2, c3);
            const escorzoFuerte3D = Math.abs(angulo2DPantalla - guia.anguloRedondeado) > 18;

            if (escorzoFuerte3D) {
              // Bajo rotación 3D hacia cámara, un transportador 2D plano mentiría por perspectiva;
              // mostramos un halo concéntrico 3D sobre la articulación activa.
              draw3DTargetHalo(ctx, c2, Boolean(guia.enRangoGuia));
            } else {
              const angleBase = Math.atan2(c1.y - c2.y, c1.x - c2.x);
              const det = (c1.x - c2.x) * (c3.y - c2.y) - (c1.y - c2.y) * (c3.x - c2.x);
              drawArcGuide(ctx, c2, angleBase, guia.rangoObjetivo, det > 0);
            }

            ctx.lineWidth = guia.tipo === 'motora' ? 6 : 4;
            ctx.strokeStyle = guia.cumple ? '#22C55E' : '#EF4444';
            ctx.beginPath();
            ctx.moveTo(c1.x, c1.y);
            ctx.lineTo(c2.x, c2.y);
            ctx.lineTo(c3.x, c3.y);
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.fillStyle = guia.cumple ? '#22C55E' : '#EF4444';
        ctx.arc(c2.x, c2.y, 8, 0, 2 * Math.PI);
        ctx.fill();

        ctx.font = 'bold 22px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.strokeText(`${guia.anguloRedondeado}°`, c2.x, c2.y - 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(`${guia.anguloRedondeado}°`, c2.x, c2.y - 16);
      }
    }

    ctx.fillStyle = colorEstado;
    for (const kp of keypoints) {
      if (kp.score > 0.5) {
        const c = toCanvasCoords(kp);
        ctx.beginPath();
        ctx.arc(c.x, c.y, 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }, []);

  const poseLoop = useCallback(() => {
    const nowMs = performance.now();
    if (engineRef.current && videoRef.current && fsmRef.current && smootherRef.current) {
      const resultadoInferencia = engineRef.current.detectVideoFrame(videoRef.current, nowMs);

      if (resultadoInferencia !== null) {
        const keypointsSuavizados = smootherRef.current.filterKeypoints(
          resultadoInferencia.keypoints,
          nowMs
        );
        const snap = fsmRef.current.update(keypointsSuavizados, nowMs);

        drawCanvas(keypointsSuavizados, snap);
        setFeedback(snap.mensaje);
        setEsCorrectoVisual(snap.esCorrecto);
        setEstadoSesion(snap);
        setMetricasMotor({
          fps: resultadoInferencia.fps,
          latenciaMs: resultadoInferencia.latenciaMs,
          delegate: resultadoInferencia.delegateActivo
        });
      }
    }

    loopRef.current = requestAnimationFrame(poseLoop);
  }, [drawCanvas]);

  const reiniciarContadores = () => {
    smootherRef.current?.reset();
    fsmRef.current?.reset();
    if (fsmRef.current) {
      setEstadoSesion(fsmRef.current._snapshotEstado());
    }
    toast.success('Contadores de sesión reiniciados.');
  };

  const detenerStreamWebcam = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  };

  const startWebcam = async () => {
    try {
      setFeedback('Accediendo a la cámara...');
      if (uploadedUrlRef.current) {
        URL.revokeObjectURL(uploadedUrlRef.current);
        uploadedUrlRef.current = null;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } }
      });
      if (videoRef.current) {
        videoRef.current.removeAttribute('src');
        videoRef.current.srcObject = stream;
      }
      smootherRef.current?.reset();
      fsmRef.current?.reset();
      setMode('webcam');
    } catch (err) {
      console.error(err);
      toast.error('No se pudo acceder a la webcam. Revisa los permisos del navegador.');
      setFeedback('No se pudo acceder a la cámara.');
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    detenerStreamWebcam();
    if (uploadedUrlRef.current) {
      URL.revokeObjectURL(uploadedUrlRef.current);
    }

    const url = URL.createObjectURL(file);
    uploadedUrlRef.current = url;

    smootherRef.current?.reset();
    fsmRef.current?.reset();

    if (videoRef.current) {
      videoRef.current.src = url;
      videoRef.current.load();
    }
    setMode('upload');
    setFeedback('Cargando vídeo grabado para análisis 3D...');
  };

  const handleVideoReady = () => {
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
      loopRef.current = requestAnimationFrame(poseLoop);
    }
  };

  const handleVideoEnd = () => {
    if (mode === 'upload') {
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
      setFeedback('Análisis del vídeo completado. Puedes revisar tus métricas y guardar.');
    }
  };

  const handleTerminar = async () => {
    if (loopRef.current) cancelAnimationFrame(loopRef.current);
    if (videoRef.current) videoRef.current.pause();
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
    setMostrarModal(true);
  };

  const enviarFeedback = async (e) => {
    e.preventDefault();
    const toastId = toast.loading('Guardando sesión y métricas 3D...');
    const resumenIA = fsmRef.current ? fsmRef.current.getResumenFinal() : {};
    try {
      await api.post('/rutinas/feedback', {
        ejercicioId: ejercicio.id,
        dificultad,
        dolor: dolorEva >= 4,
        dolorEva,
        modoFuente: mode === 'upload' ? 'video_subido' : 'webcam',
        ...resumenIA,
        comentarios
      });
      toast.success('¡Sesión guardada correctamente!', { id: toastId });
      navigate('/rutinas');
    } catch {
      toast.error('Error al guardar el progreso.', { id: toastId });
      if (videoRef.current && mode === 'webcam') {
        videoRef.current.play();
        loopRef.current = requestAnimationFrame(poseLoop);
      }
    }
  };

  if (cargando) {
    return (
      <div className="entrenamiento-container">
        <div className="tarjeta" style={{ padding: '3rem 2rem' }}>
          <h3>{mensajeCarga}</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="entrenamiento-container">
      <Link to="/rutinas" className="entrenamiento-back-link">
        <ArrowLeft size={15} /> Volver a Mis Rutinas
      </Link>

      {/* Cabecera de contexto de pauta */}
      <header className="entrenamiento-header">
        <div>
          <h1>{ejercicio ? ejercicio.nombreEjercicio : 'Entrenamiento 3D'}</h1>
          <p className="pauta-subtitulo tabular-nums">
            Pauta asignada: <strong>{ejercicio?.series || 3} series</strong> &times;{' '}
            <strong>{ejercicio?.repeticiones || 10} repeticiones</strong> · Geometría Vectorial 3D
          </p>
        </div>

        <div className="controles-rendimiento">
          <select
            aria-label="Perfil de rendimiento IA"
            value={perfilRendimiento}
            onChange={(e) => handleCambioPerfil(e.target.value)}
          >
            {Object.values(PERFILES_RENDIMIENTO_IA).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Selector inicial: Webcam en directo vs Vídeo subido en diferido */}
      {mode === 'select' && (
        <div className="mode-selector tarjeta">
          <h3>Elige cómo quieres realizar tu sesión</h3>
          <p className="mode-ayuda">
            Puedes colocarte en diagonal o de frente: el motor 3D mide tus ángulos reales en el espacio sin enviar ninguna imagen fuera de tu dispositivo.
          </p>

          <div className="botones-fuente">
            <button type="button" className="boton-primario" onClick={startWebcam}>
              <Camera size={19} /> Usar Webcam en Directo
            </button>

            <input
              type="file"
              id="upload-video-3d"
              accept="video/*"
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />
            <label htmlFor="upload-video-3d" className="boton-secundario">
              <Upload size={19} /> Subir Vídeo Grabado
            </label>
          </div>
        </div>
      )}

      {/* ESCENARIO INMERSIVO (Soporta Pantalla Completa con HUD flotante) */}
      <div
        ref={stageRef}
        className={`stage-entrenamiento ${esPantallaCompleta ? 'fullscreen' : ''}`}
        style={{ display: mode === 'select' ? 'none' : 'flex' }}
      >
        {/* Barra HUD Superior */}
        <div className="hud-top-bar tabular-nums">
          {tieneReglaMotora ? (
            <>
              <div className="hud-kpi">
                <span className="hud-kpi-label">SERIE</span>
                <strong className="hud-kpi-val">
                  {Math.min(estadoSesion.serieActual, estadoSesion.seriesObjetivo)} /{' '}
                  {estadoSesion.seriesObjetivo}
                </strong>
              </div>

              <div className="hud-kpi principal">
                <span className="hud-kpi-label">REPETICIONES</span>
                <strong className="hud-kpi-val">
                  {estadoSesion.repsEnSerieActual} / {estadoSesion.repeticionesObjetivo}
                </strong>
              </div>

              <div className="hud-kpi">
                <span className="hud-kpi-label">CALIDAD</span>
                <strong className="hud-kpi-val texto-ok">
                  {estadoSesion.repeticionesValidas} ok
                  {estadoSesion.repeticionesIncorrectas > 0 && (
                    <span className="texto-comp">
                      {' '}
                      · {estadoSesion.repeticionesIncorrectas} comp.
                    </span>
                  )}
                </strong>
              </div>
            </>
          ) : (
            <div className="hud-kpi principal">
              <span className="hud-kpi-label">MODO</span>
              <strong className="hud-kpi-val">Vigilancia Postural 3D</strong>
            </div>
          )}

          <div className="hud-kpi">
            <span className="hud-kpi-label">ÁNGULO 3D / ROM</span>
            <strong className="hud-kpi-val">
              {estadoSesion.anguloActual !== null ? `${estadoSesion.anguloActual}°` : '--'}
              {estadoSesion.anguloMinAlcanzado !== null && (
                <small className="hud-rom-sub">
                  {' '}
                  ({Math.round(estadoSesion.anguloMinAlcanzado)}°–
                  {Math.round(estadoSesion.anguloMaxAlcanzado)}°)
                </small>
              )}
            </strong>
          </div>

          <div className="hud-top-actions">
            <button
              type="button"
              className="btn-hud-icon"
              onClick={reiniciarContadores}
              title="Reiniciar contadores"
            >
              <RotateCcw size={17} />
            </button>
            <button
              type="button"
              className="btn-hud-icon"
              onClick={togglePantallaCompleta}
              title={esPantallaCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}
            >
              {esPantallaCompleta ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>
        </div>

        {/* Contenedor de Vídeo + Canvas AR */}
        <div className="media-container">
          <video
            ref={videoRef}
            id="video-feed"
            muted={mode === 'webcam'}
            playsInline
            onCanPlay={handleVideoReady}
            onEnded={handleVideoEnd}
            controls={mode === 'upload'}
          />
          <canvas ref={canvasRef} id="pose-canvas" width="640" height="480" />

          {/* Overlay de Descanso entre Series */}
          {estadoSesion.fase === 'DESCANSO_SERIE' && (
            <div className="overlay-descanso tabular-nums">
              <h4>Serie {estadoSesion.seriesCompletadas} completada</h4>
              <div className="reloj-descanso">{estadoSesion.descansoRestanteSegs}s</div>
              <p>Recupera el aliento antes de la siguiente serie</p>
              <button
                type="button"
                className="boton-primario"
                onClick={() => fsmRef.current?.saltarDescanso()}
              >
                <SkipForward size={17} /> Saltar descanso
              </button>
            </div>
          )}

          {/* Overlay de Rutina Terminada */}
          {estadoSesion.fase === 'SESION_COMPLETADA' && (
            <div className="overlay-descanso completada">
              <CheckCircle2 size={44} color="#88D498" />
              <h4>¡Objetivo completado!</h4>
              <p className="tabular-nums">
                {estadoSesion.repeticionesValidas} repeticiones válidas · Precisión postural:{' '}
                {estadoSesion.precisionPosturalPct ?? 100}%
              </p>
              <button type="button" className="boton-primario" onClick={handleTerminar}>
                Guardar Resultados
              </button>
            </div>
          )}
        </div>

        {/* Banner Inferior de Feedback en Vivo */}
        <div className={`hud-feedback-banner ${esCorrectoVisual ? 'ok' : 'alerta'}`}>
          <div className="feedback-texto">
            <strong>{feedback}</strong>
            <span className="telemetria-fps tabular-nums">
              {metricasMotor.delegate} · {metricasMotor.fps} FPS ({metricasMotor.latenciaMs} ms)
              {estadoSesion.precisionPosturalPct !== null &&
                ` · Precisión: ${estadoSesion.precisionPosturalPct}%`}
            </span>
          </div>

          <div className="hud-bottom-buttons">
            {mode === 'webcam' ? (
              <label htmlFor="cambiar-a-video" className="btn-cambiar-fuente">
                <Upload size={15} /> Vídeo
                <input
                  type="file"
                  id="cambiar-a-video"
                  accept="video/*"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
            ) : (
              <button type="button" className="btn-cambiar-fuente" onClick={startWebcam}>
                <Camera size={15} /> Webcam
              </button>
            )}

            <button type="button" onClick={handleTerminar} className="boton-primario btn-terminar-hud">
              Terminar y Guardar
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Cierre de Sesión */}
      {mostrarModal && (
        <div className="modal-overlay">
          <div className="modal-contenido">
            <div className="modal-header">
              <h3>Resumen de tu Sesión</h3>
            </div>

            <div className="resumen-telemetria-modal tabular-nums">
              <div>
                <span>Reps válidas</span>
                <strong>{estadoSesion.repeticionesValidas}</strong>
              </div>
              <div>
                <span>Compensadas</span>
                <strong>{estadoSesion.repeticionesIncorrectas}</strong>
              </div>
              <div>
                <span>ROM 3D</span>
                <strong>
                  {estadoSesion.anguloMinAlcanzado !== null
                    ? `${Math.round(estadoSesion.anguloMinAlcanzado)}°–${Math.round(estadoSesion.anguloMaxAlcanzado)}°`
                    : 'N/A'}
                </strong>
              </div>
              <div>
                <span>Precisión</span>
                <strong>
                  {estadoSesion.precisionPosturalPct !== null
                    ? `${estadoSesion.precisionPosturalPct}%`
                    : 'N/A'}
                </strong>
              </div>
            </div>

            <form onSubmit={enviarFeedback}>
              <div className="form-grupo">
                <label>Esfuerzo / Dificultad percibida</label>
                <select value={dificultad} onChange={(e) => setDificultad(e.target.value)}>
                  <option>Muy Fácil</option>
                  <option>Fácil</option>
                  <option>Normal</option>
                  <option>Difícil</option>
                  <option>Imposible</option>
                </select>
              </div>

              <div className={`eva-panel eva-${metaEvaActual.nivel}`}>
                <div className="eva-header">
                  <label htmlFor="slider-dolor-eva">Escala Clínica de Dolor (EVA)</label>
                  <span className={`eva-badge eva-${metaEvaActual.nivel} tabular-nums`}>
                    EVA {dolorEva} / 10 · {metaEvaActual.etiqueta}
                  </span>
                </div>

                <input
                  id="slider-dolor-eva"
                  type="range"
                  min="0"
                  max="10"
                  step="1"
                  value={dolorEva}
                  onChange={(e) => setDolorEva(Number(e.target.value))}
                  className={`eva-slider eva-${metaEvaActual.nivel}`}
                />

                <div className="eva-pasos tabular-nums" role="group" aria-label="Seleccionar nivel EVA">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`eva-paso-btn ${dolorEva === val ? 'activo' : ''} ${
                        val >= 7 ? 'zona-alta' : val >= 4 ? 'zona-media' : 'zona-leve'
                      }`}
                      onClick={() => setDolorEva(val)}
                    >
                      {val}
                    </button>
                  ))}
                </div>

                <p className="eva-ayuda">{metaEvaActual.ayuda}</p>
              </div>

              <div className="form-grupo">
                <textarea
                  value={comentarios}
                  onChange={(e) => setComentarios(e.target.value)}
                  placeholder="Observaciones opcionales para tu fisioterapeuta..."
                  rows="3"
                />
              </div>

              <button type="submit" className="boton-primario" style={{ width: '100%' }}>
                Guardar en mi Historial
              </button>
              <button
                type="button"
                className="boton-secundario"
                style={{ width: '100%', marginTop: '0.6rem' }}
                onClick={() => {
                  setMostrarModal(false);
                  if (videoRef.current && mode === 'webcam') {
                    videoRef.current.play();
                    loopRef.current = requestAnimationFrame(poseLoop);
                  }
                }}
              >
                Seguir entrenando
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default EjercicioEntrenamientoPage;
