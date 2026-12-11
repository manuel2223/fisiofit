/**
 * Implementación del Filtro 1€ (One-Euro Filter — Casiez, Roussel & Vogel, CHI 2012)
 * adaptado para trayectorias biomecánicas 2D y 3D en tiempo real.
 *
 * Ventaja frente a EMA fijo:
 * - En reposo / mantenimiento isométrico (velocidad baja): frecuencia de corte mínima -> elimina el jitter.
 * - En movimiento rápido (fase concéntrica/excéntrica): abre la frecuencia proporcionalmente a |dx/dt| -> cero lag
 *   y sin achatar los picos reales de rango articular (ROM).
 */

function smoothingFactor(dtSeconds, cutoffHz) {
  const r = 2 * Math.PI * cutoffHz * dtSeconds;
  return r / (r + 1);
}

export class ScalarOneEuroFilter {
  constructor({ minCutoff = 1.2, beta = 0.35, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrevMs = null;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrevMs = null;
  }

  filter(value, timestampMs) {
    if (this.xPrev === null || this.tPrevMs === null) {
      this.xPrev = value;
      this.tPrevMs = timestampMs;
      return value;
    }

    const dtSeconds = Math.max((timestampMs - this.tPrevMs) / 1000.0, 1.0 / 120.0);
    this.tPrevMs = timestampMs;

    // 1. Estimar y filtrar la derivada (velocidad de movimiento)
    const dxRaw = (value - this.xPrev) / dtSeconds;
    const alphaD = smoothingFactor(dtSeconds, this.dCutoff);
    const dxHat = alphaD * dxRaw + (1 - alphaD) * this.dxPrev;
    this.dxPrev = dxHat;

    // 2. Ajustar dinámicamente la frecuencia de corte según la velocidad
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const alpha = smoothingFactor(dtSeconds, cutoff);

    // 3. Filtrar la posición
    const xHat = alpha * value + (1 - alpha) * this.xPrev;
    this.xPrev = xHat;
    return xHat;
  }
}

export class PoseOneEuroSmoother {
  /**
   * @param {Object} options
   * @param {number} options.minCutoff2D - Corte base para coordenadas de pantalla
   * @param {number} options.beta2D - Ganancia de velocidad en pantalla
   * @param {number} options.minCutoff3D - Corte base en metros 3D (más estricto contra ruido en eje Z)
   * @param {number} options.beta3D - Ganancia de velocidad en metros/s
   */
  constructor({
    minCutoff2D = 1.4,
    beta2D = 0.015,
    minCutoff3D = 1.15,
    beta3D = 0.42,
    minCutoffZ = 0.65,
    betaZ = 0.18
  } = {}) {
    this.config2D = { minCutoff: minCutoff2D, beta: beta2D, dCutoff: 1.0 };
    this.config3DXY = { minCutoff: minCutoff3D, beta: beta3D, dCutoff: 1.0 };
    // El eje Z monocular presenta mayor varianza de alta frecuencia que X/Y; se filtra con corte más estricto
    this.config3DZ = { minCutoff: minCutoffZ, beta: betaZ, dCutoff: 1.0 };
    this.channels = new Map();
  }

  reset() {
    this.channels.clear();
  }

  _getChannel(name) {
    if (!this.channels.has(name)) {
      this.channels.set(name, {
        x2d: new ScalarOneEuroFilter(this.config2D),
        y2d: new ScalarOneEuroFilter(this.config2D),
        x3d: new ScalarOneEuroFilter(this.config3DXY),
        y3d: new ScalarOneEuroFilter(this.config3DXY),
        z3d: new ScalarOneEuroFilter(this.config3DZ)
      });
    }
    return this.channels.get(name);
  }

  filterKeypoints(keypoints, timestampMs = performance.now()) {
    if (!Array.isArray(keypoints)) return [];

    return keypoints.map((kp) => {
      if (!kp || (typeof kp.score === 'number' && kp.score < 0.2)) {
        return kp;
      }

      const ch = this._getChannel(kp.name);
      const nextKp = {
        ...kp,
        x: ch.x2d.filter(kp.x, timestampMs),
        y: ch.y2d.filter(kp.y, timestampMs)
      };

      if (kp.world) {
        nextKp.world = {
          x: ch.x3d.filter(kp.world.x, timestampMs),
          y: ch.y3d.filter(kp.world.y, timestampMs),
          z: ch.z3d.filter(kp.world.z, timestampMs)
        };
      }

      return nextKp;
    });
  }
}
