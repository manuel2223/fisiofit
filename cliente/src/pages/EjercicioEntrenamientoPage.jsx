import React, { useRef, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import {
  PoseEngineAdapter,
  PERFILES_RENDIMIENTO_IA,
  CONEXIONES_TORSO_EXTREMIDADES
} from '../utils/poseEngine';
import { PoseOneEuroSmoother } from '../utils/oneEuroFilter';
import { BiomechanicalSessionEngine } from '../utils/repCounterFSM';
import './EjercicioEntrenamientoPage.css';

function EjercicioEntrenamientoPage() {
  const { ejercicioId } = useParams();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const smootherRef = useRef(null);
  const fsmRef = useRef(null);
  const loopRef = useRef(null);

  const [cargando, setCargando] = useState(true);
  const [mensajeCarga, setMensajeCarga] = useState('Cargando ejercicio...');
  const [ejercicio, setEjercicio] = useState(null);
  const [feedback, setFeedback] = useState('Selecciona la fuente de vídeo');
  const [mode, setMode] = useState('select');
  const [perfilRendimiento, setPerfilRendimiento] = useState('ligero');
  const [metricasMotor, setMetricasMotor] = useState({ fps: 0, latenciaMs: 0, delegate: '' });
  const [estadoSesion, setEstadoSesion] = useState(null);

  const [mostrarModal, setMostrarModal] = useState(false);
  const [dificultad, setDificultad] = useState('Normal');
  const [dolor, setDolor] = useState(false);
  const [comentarios, setComentarios] = useState('');

  useEffect(() => {
    let cancelado = false;

    const setupEngine = async () => {
      try {
        setMensajeCarga('Cargando pauta clínica...');
        const res = await api.get(`/rutinas/ejercicio/${ejercicioId}`);
        if (cancelado) return;
        const ejData = res.data;
        setEjercicio(ejData);

        smootherRef.current = new PoseOneEuroSmoother();
        fsmRef.current = new BiomechanicalSessionEngine({
          reglasPostura: ejData.reglasPostura,
          seriesObjetivo: ejData.series || 3,
          repeticionesObjetivo: ejData.repeticiones || 10,
          descansoSegundos: ejData.descansoSegundos ?? 30
        });

        setMensajeCarga('Inicializando motor 3D ligero (WASM)...');
        const poseEngine = new PoseEngineAdapter('ligero');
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
        setMensajeCarga(err.response?.data?.msg || `Error al iniciar IA: ${err.message}`);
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
    };
  }, [ejercicioId]);

  const handleCambioPerfil = (nuevoId) => {
    setPerfilRendimiento(nuevoId);
    if (engineRef.current) {
      engineRef.current.setPerfil(nuevoId);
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

    ctx.strokeStyle = 'gold';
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

  const drawCanvas = (keypoints, snapshotFsm) => {
    if (!canvasRef.current || !videoRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const canvasWidth = canvasRef.current.width;
    const canvasHeight = canvasRef.current.height;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const videoWidth = videoRef.current.videoWidth;
    const videoHeight = videoRef.current.videoHeight;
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

    // 1. Esqueleto corporal base sutil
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

    // 2. Guías activas y ángulos 3D medidos sin mutar estado
    for (const guia of snapshotFsm.guiasDibujo || []) {
      const [p1Name, p2Name, p3Name] = guia.nombresActivos;
      const kp1 = kpMap.get(p1Name);
      const kp2 = kpMap.get(p2Name);

      if (kp1 && kp2) {
        const c1 = toCanvasCoords(kp1);
        const c2 = toCanvasCoords(kp2);

        if (p3Name === 'vertical') {
          drawArcGuide(ctx, c2, -Math.PI / 2, guia.rangoObjetivo, true);
        } else {
          const kp3 = kpMap.get(p3Name);
          if (kp3) {
            const c3 = toCanvasCoords(kp3);
            const angleBase = Math.atan2(c1.y - c2.y, c1.x - c2.x);
            const det = (c1.x - c2.x) * (c3.y - c2.y) - (c1.y - c2.y) * (c3.x - c2.x);
            drawArcGuide(ctx, c2, angleBase, guia.rangoObjetivo, det > 0);

            ctx.lineWidth = 6;
            ctx.strokeStyle = guia.cumple ? '#22C55E' : '#EF4444';
            ctx.beginPath();
            ctx.moveTo(c1.x, c1.y);
            ctx.lineTo(c2.x, c2.y);
            ctx.lineTo(c3.x, c3.y);
            ctx.stroke();
          }
        }

        // Etiqueta de grados 3D en el vértice articular
        ctx.beginPath();
        ctx.fillStyle = guia.cumple ? '#22C55E' : '#EF4444';
        ctx.arc(c2.x, c2.y, 8, 0, 2 * Math.PI);
        ctx.fill();

        ctx.font = 'bold 22px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.strokeText(`${guia.anguloRedondeado}° (3D)`, c2.x, c2.y - 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(`${guia.anguloRedondeado}° (3D)`, c2.x, c2.y - 16);
      }
    }

    // 3. Puntos articulares visibles
    ctx.fillStyle = colorEstado;
    for (const kp of keypoints) {
      if (kp.score > 0.5) {
        const c = toCanvasCoords(kp);
        ctx.beginPath();
        ctx.arc(c.x, c.y, 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  };

  const poseLoop = () => {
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
        setEstadoSesion(snap);
        setMetricasMotor({
          fps: resultadoInferencia.fps,
          latenciaMs: resultadoInferencia.latenciaMs,
          delegate: resultadoInferencia.delegateActivo
        });
      }
    }

    loopRef.current = requestAnimationFrame(poseLoop);
  };

  const startWebcam = async () => {
    try {
      setFeedback('Accediendo a la cámara...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } }
      });
      if (videoRef.current) {
        videoRef.current.src = '';
        videoRef.current.srcObject = stream;
      }
      smootherRef.current?.reset();
      fsmRef.current?.reset();
      setMode('webcam');
    } catch (err) {
      console.error(err);
      setFeedback('No se pudo acceder a la cámara.');
    }
  };

  const handleVideoReady = () => {
    if (videoRef.current) {
      videoRef.current.play();
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
      loopRef.current = requestAnimationFrame(poseLoop);
      setFeedback(mode === 'webcam' ? '¡Motor 3D activo!' : '¡Analizando vídeo!');
    }
  };

  const handleVideoEnd = () => {
    if (mode === 'upload') {
      if (loopRef.current) cancelAnimationFrame(loopRef.current);
      setFeedback('Análisis del vídeo finalizado.');
    }
  };

  const handleTerminar = () => {
    if (loopRef.current) cancelAnimationFrame(loopRef.current);
    if (videoRef.current) videoRef.current.pause();
    setMostrarModal(true);
  };

  const enviarFeedback = async (e) => {
    e.preventDefault();
    const toastId = toast.loading('Guardando sesión...');
    const resumenIA = fsmRef.current ? fsmRef.current.getResumenFinal() : {};
    try {
      await api.post('/rutinas/feedback', {
        ejercicioId: ejercicio.id,
        dificultad,
        dolor,
        modoFuente: mode === 'upload' ? 'video_subido' : 'webcam',
        ...resumenIA,
        comentarios
      });
      toast.success('¡Progreso y telemetría 3D guardados!', { id: toastId });
      navigate('/rutinas');
    } catch {
      toast.error('Error al guardar el progreso.', { id: toastId });
      if (videoRef.current && mode === 'webcam') videoRef.current.play();
    }
  };

  if (cargando) {
    return (
      <div className="entrenamiento-container">
        <h3>{mensajeCarga}</h3>
      </div>
    );
  }

  return (
    <div className="entrenamiento-container">
      <h2>{ejercicio ? ejercicio.nombreEjercicio : 'Entrenamiento 3D'}</h2>

      <div style={{ margin: '0.75rem auto', maxWidth: '420px' }}>
        <select
          value={perfilRendimiento}
          onChange={(e) => handleCambioPerfil(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-borde)',
            fontSize: '0.88rem'
          }}
        >
          {Object.values(PERFILES_RENDIMIENTO_IA).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {mode === 'select' && (
        <div className="mode-selector">
          <button className="boton-primario" onClick={startWebcam}>
            Usar Webcam en Directo (3D)
          </button>
        </div>
      )}

      <div className="media-container" style={{ display: mode === 'select' ? 'none' : 'block' }}>
        <video
          ref={videoRef}
          id="video-feed"
          width="640"
          height="480"
          muted={mode === 'webcam'}
          playsInline
          onCanPlay={handleVideoReady}
          onEnded={handleVideoEnd}
          controls={mode === 'upload'}
        />
        <canvas ref={canvasRef} id="pose-canvas" width="640" height="480" />
      </div>

      {mode !== 'select' && (
        <p className="tabular-nums" style={{ fontSize: '0.82rem', color: 'var(--color-texto-secundario)' }}>
          Motor: {metricasMotor.delegate} · Inferencia: {metricasMotor.fps} FPS ({metricasMotor.latenciaMs} ms/frame)
          {estadoSesion?.anguloMinAlcanzado !== null && estadoSesion?.anguloMinAlcanzado !== undefined && (
            <>
              {' '}
              · ROM medido: {estadoSesion.anguloMinAlcanzado}º – {estadoSesion.anguloMaxAlcanzado}º
            </>
          )}
        </p>
      )}

      <div className="feedback-box">
        <h3>IA 3D: {feedback}</h3>
        {mode !== 'select' && (
          <button
            onClick={handleTerminar}
            className="boton-primario"
            style={{ marginTop: '1rem', width: '100%' }}
          >
            Terminar y Guardar
          </button>
        )}
      </div>

      {mostrarModal && (
        <div className="modal-overlay">
          <div className="modal-contenido">
            <div className="modal-header">
              <h3>Resumen de la Sesión</h3>
            </div>
            <form onSubmit={enviarFeedback}>
              <div className="form-grupo">
                <label>Dificultad percibida</label>
                <select value={dificultad} onChange={(e) => setDificultad(e.target.value)}>
                  <option>Muy Fácil</option>
                  <option>Fácil</option>
                  <option>Normal</option>
                  <option>Difícil</option>
                  <option>Imposible</option>
                </select>
              </div>
              <div
                className="form-grupo"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.8rem',
                  background: '#FFF5F5',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px dashed #FEB2B2'
                }}
              >
                <input
                  type="checkbox"
                  checked={dolor}
                  onChange={(e) => setDolor(e.target.checked)}
                  className="checkbox-dolor"
                />
                <label
                  style={{ margin: 0, color: '#C53030', fontWeight: 'bold', cursor: 'pointer' }}
                  onClick={() => setDolor(!dolor)}
                >
                  ¿Has sentido dolor?
                </label>
              </div>
              <div className="form-grupo">
                <textarea
                  value={comentarios}
                  onChange={(e) => setComentarios(e.target.value)}
                  placeholder="Comentarios sobre el ejercicio..."
                  rows="3"
                />
              </div>
              <button type="submit" className="boton-primario" style={{ width: '100%' }}>
                Enviar
              </button>
              <button
                type="button"
                className="boton-secundario"
                style={{ width: '100%', marginTop: '0.5rem' }}
                onClick={() => {
                  setMostrarModal(false);
                  if (mode === 'webcam') {
                    videoRef.current.play();
                    loopRef.current = requestAnimationFrame(poseLoop);
                  }
                }}
              >
                Cancelar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default EjercicioEntrenamientoPage;
