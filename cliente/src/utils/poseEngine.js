import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

const WASM_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const MODEL_LITE_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export const PERFILES_RENDIMIENTO_IA = {
  ligero: {
    id: 'ligero',
    label: 'Modo Ligero (PC modesto / Móvil — 320p · 20 FPS)',
    maxWidth: 320,
    targetFps: 20
  },
  alto: {
    id: 'alto',
    label: 'Modo Alta Fluidez (Equipo potente — 480p · 30 FPS)',
    maxWidth: 480,
    targetFps: 30
  }
};

const LANDMARK_NAMES_33 = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index'
];

export const CONEXIONES_TORSO_EXTREMIDADES = [
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle']
];

/**
 * Adaptador desacoplado de Visión por Computador 3D sobre WebAssembly SIMD (PoseLandmarker Lite).
 * - Cero dependencia de TensorFlow.js.
 * - Reescalado previo en buffer offscreen (320p o 480p) para no saturar buses GPU/CPU modestos.
 * - Limitador de tasa de inferencia (Frame Throttling) desacoplado del refresco de vídeo.
 * - Coordenadas duales: píxeles 2D para renderizado AR + worldLandmarks 3D en metros (GHUM) para ángulos invariantes al giro.
 */
export class PoseEngineAdapter {
  constructor(perfilInicial = 'ligero') {
    this.landmarker = null;
    this.delegateActivo = null;
    this.perfil = PERFILES_RENDIMIENTO_IA[perfilInicial] || PERFILES_RENDIMIENTO_IA.ligero;

    this.offscreenCanvas = document.createElement('canvas');
    this.offscreenCtx = this.offscreenCanvas.getContext('2d', { willReadFrequently: false });

    this.lastInferenceWallMs = 0;
    this.lastMediaPipeTimestampMs = 0;

    this.latenciaMs = 0;
    this.fps = 0;
    this._frameTimestamps = [];
  }

  setPerfil(nuevoPerfilId) {
    if (PERFILES_RENDIMIENTO_IA[nuevoPerfilId]) {
      this.perfil = PERFILES_RENDIMIENTO_IA[nuevoPerfilId];
    }
  }

  async init() {
    const visionFileset = await FilesetResolver.forVisionTasks(WASM_CDN_URL);

    const commonOptions = {
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputSegmentationMasks: false
    };

    try {
      this.landmarker = await PoseLandmarker.createFromOptions(visionFileset, {
        ...commonOptions,
        baseOptions: {
          modelAssetPath: MODEL_LITE_URL,
          delegate: 'GPU'
        }
      });
      this.delegateActivo = 'GPU (WebGL + WASM)';
    } catch (gpuError) {
      console.warn('Delegado GPU no disponible, activando respaldo CPU WASM SIMD:', gpuError);
      this.landmarker = await PoseLandmarker.createFromOptions(visionFileset, {
        ...commonOptions,
        baseOptions: {
          modelAssetPath: MODEL_LITE_URL,
          delegate: 'CPU'
        }
      });
      this.delegateActivo = 'CPU (WASM SIMD)';
    }

    return this.delegateActivo;
  }

  /**
   * Evalúa un fotograma solo si ha transcurrido el intervalo objetivo del perfil (ej. 50ms = 20 FPS).
   * Devuelve `null` si aún no toca inferir para mantener el hilo principal ligero a 60 FPS.
   */
  detectVideoFrame(videoElement, nowMs = performance.now()) {
    if (!this.landmarker || !videoElement || videoElement.readyState < 2) {
      return null;
    }

    const minIntervalMs = 1000 / this.perfil.targetFps;
    if (nowMs - this.lastInferenceWallMs < minIntervalMs) {
      return null;
    }

    const vw = videoElement.videoWidth;
    const vh = videoElement.videoHeight;
    if (!vw || !vh) return null;

    this.lastInferenceWallMs = nowMs;

    // 1. Reducir imagen al buffer ligero (ej. 320x240) antes de cruzar la frontera JS -> WASM
    const scale = Math.min(1, this.perfil.maxWidth / vw);
    const targetW = Math.max(64, Math.round(vw * scale));
    const targetH = Math.max(64, Math.round(vh * scale));

    if (this.offscreenCanvas.width !== targetW || this.offscreenCanvas.height !== targetH) {
      this.offscreenCanvas.width = targetW;
      this.offscreenCanvas.height = targetH;
    }

    this.offscreenCtx.drawImage(videoElement, 0, 0, targetW, targetH);

    // 2. Garantizar timestamp estrictamente creciente para MediaPipe Video Runner
    const safeTimestampMs = Math.max(Math.round(nowMs), this.lastMediaPipeTimestampMs + 1);
    this.lastMediaPipeTimestampMs = safeTimestampMs;

    const t0 = performance.now();
    let keypoints = [];

    this.landmarker.detectForVideo(this.offscreenCanvas, safeTimestampMs, (result) => {
      if (result.landmarks && result.landmarks.length > 0) {
        const lm2D = result.landmarks[0];
        const lm3D = result.worldLandmarks?.[0] || null;

        keypoints = lm2D.map((pt, idx) => ({
          name: LANDMARK_NAMES_33[idx] || `point_${idx}`,
          x: pt.x * vw,
          y: pt.y * vh,
          score: typeof pt.visibility === 'number' ? pt.visibility : 0.9,
          world: lm3D?.[idx]
            ? {
                x: lm3D[idx].x,
                y: lm3D[idx].y,
                z: lm3D[idx].z
              }
            : null
        }));
      }
    });

    const t1 = performance.now();
    this.latenciaMs = Math.round(t1 - t0);

    // 3. Calcular FPS efectivos en ventana deslizante de 1 segundo
    this._frameTimestamps.push(t1);
    while (this._frameTimestamps.length > 0 && t1 - this._frameTimestamps[0] > 1000) {
      this._frameTimestamps.shift();
    }
    this.fps = this._frameTimestamps.length;

    return {
      keypoints,
      latenciaMs: this.latenciaMs,
      fps: this.fps,
      delegateActivo: this.delegateActivo
    };
  }

  dispose() {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
