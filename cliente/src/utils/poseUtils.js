/**
 * Motor Geométrico Biomecánico 3D y 2D — FisioFit 2.0
 *
 * Prioriza coordenadas métricas 3D reales (worldLandmarks en metros centrados en cadera)
 * mediante producto escalar en R^3 para lograr invarianza frente a la rotación del paciente
 * respecto a la cámara, manteniendo respaldo trigonométrico 2D cuando solo existen píxeles.
 */

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function extract3D(point) {
  if (!point) return null;
  if (point.world && typeof point.world.x === 'number' && typeof point.world.z === 'number') {
    return point.world;
  }
  if (typeof point.z === 'number' && ! point.is2DOnly) {
    return { x: point.x, y: point.y, z: point.z };
  }
  return null;
}

/**
 * Ángulo plano 2D clásico (proyección en pantalla). Sensible a rotación de cámara (escorzo).
 */
export function calculateAngle2D(a, b, c) {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180.0) / Math.PI);
  if (angle > 180.0) {
    angle = 360.0 - angle;
  }
  return angle;
}

/**
 * Ángulo anatómico en el espacio 3D (R^3) con vértice en `b` entre los vectores BA y BC,
 * con estabilización planar métrica guiada por índice de escorzo (foreshortening ratio):
 * - Cuando los segmentos tienen desplazamiento real en profundidad Z (rhoMin <= 0.93, ej. sentadilla
 *   vista en diagonal o de frente): usa 100% geometría vectorial 3D pura (invariante a la rotación).
 * - Cuando ambos segmentos están contenidos >93% en el plano métrico XY de cámara (rhoMin > 0.93, ej.
 *   pierna extendida en bipedestación o perfil lateral puro): atenúa suavemente las pequeñas desviaciones
 *   espurias de profundidad Z monocular usando la proyección métrica XY (pA, pB, pC).
 */
export function calculateAngle3D(a, b, c) {
  const pA = extract3D(a);
  const pB = extract3D(b);
  const pC = extract3D(c);

  if (!pA || !pB || !pC) {
    return calculateAngle2D(a, b, c);
  }

  const ux = pA.x - pB.x;
  const uy = pA.y - pB.y;
  const uz = pA.z - pB.z;

  const vx = pC.x - pB.x;
  const vy = pC.y - pB.y;
  const vz = pC.z - pB.z;

  const normU = Math.hypot(ux, uy, uz);
  const normV = Math.hypot(vx, vy, vz);

  if (normU < 1e-6 || normV < 1e-6) {
    return 0;
  }

  const dot = ux * vx + uy * vy + uz * vz;
  const cosTheta = clamp(dot / (normU * normV), -1.0, 1.0);
  const angle3D = (Math.acos(cosTheta) * 180.0) / Math.PI;

  const rhoU = Math.hypot(ux, uy) / normU;
  const rhoV = Math.hypot(vx, vy) / normV;
  const rhoMin = Math.min(rhoU, rhoV);

  // Solo amortigua ruido Z residual cuando ambos huesos yacen casi por completo en el plano XY
  // y la diferencia con el plano XY es ruido monocular moderado (< 28º), nunca una flexión real en Z
  if (rhoMin > 0.93) {
    const anglePlanarXY = calculateAngle2D(pA, pB, pC);
    if (Math.abs(anglePlanarXY - angle3D) < 28.0) {
      const pesoPlanar = clamp((rhoMin - 0.93) / 0.06, 0.0, 0.7);
      return anglePlanarXY * pesoPlanar + angle3D * (1.0 - pesoPlanar);
    }
  }

  return angle3D;
}

// Alias retrocompatible que usa 3D automáticamente cuando está disponible
export const calculateAngle = calculateAngle3D;

/**
 * Inclinación 2D respecto al eje vertical de pantalla.
 */
export function calculateIncline2D(puntoSuperior, puntoInferior) {
  const dy = puntoSuperior.y - puntoInferior.y;
  const dx = puntoSuperior.x - puntoInferior.x;

  const radians = Math.atan2(dx, dy);
  let angle = Math.abs((radians * 180.0) / Math.PI);
  if (angle > 90.0) {
    angle = 180.0 - angle;
  }
  return angle;
}

/**
 * Inclinación real del tronco en 3D respecto al vector vertical gravitatorio (0, -1, 0).
 * Detecta tanto flexión anterior del tronco (eje Z) como inclinación lateral (eje X)
 * independientemente de si el paciente mira a cámara, está a 45º o de perfil.
 */
export function calculateIncline3D(shoulder, hip) {
  const s3 = extract3D(shoulder);
  const h3 = extract3D(hip);

  if (!s3 || !h3) {
    return calculateIncline2D(shoulder, hip);
  }

  const tx = s3.x - h3.x;
  const ty = s3.y - h3.y;
  const tz = s3.z - h3.z;

  const norm = Math.hypot(tx, ty, tz);
  if (norm < 1e-6) return 0;

  // En coordenadas MediaPipe World, Y apunta hacia abajo -> hombro erguido tiene ty negativo
  const cosVertical = clamp(Math.abs(ty) / norm, 0.0, 1.0);
  return (Math.acos(cosVertical) * 180.0) / Math.PI;
}

export const calculateIncline = calculateIncline3D;

/**
 * Suavizado clásico por Media Móvil Exponencial (EMA) — conservado para comparativas experimentales TFG.
 */
export function smoothKeypointsEMA(currentKeypoints, previousKeypoints, alpha = 0.5) {
  if (!previousKeypoints || previousKeypoints.length === 0) {
    return currentKeypoints;
  }

  return currentKeypoints.map((kp, index) => {
    const prev = previousKeypoints[index];
    if (!prev || prev.name !== kp.name) {
      return kp;
    }

    const smoothed = {
      ...kp,
      x: kp.x * alpha + prev.x * (1 - alpha),
      y: kp.y * alpha + prev.y * (1 - alpha)
    };

    if (kp.world && prev.world) {
      smoothed.world = {
        x: kp.world.x * alpha + prev.world.x * (1 - alpha),
        y: kp.world.y * alpha + prev.world.y * (1 - alpha),
        z: kp.world.z * alpha + prev.world.z * (1 - alpha)
      };
    }

    return smoothed;
  });
}

export const smoothKeypoints = smoothKeypointsEMA;
