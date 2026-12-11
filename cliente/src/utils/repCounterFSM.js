import { calculateAngle3D, calculateIncline3D } from './poseUtils';

/**
 * Diccionario anatómico estándar compatible con 3D (MediaPipe Tasks Vision) y 2D (COCO 17).
 */
export const ARTICULACIONES_BIOMECANICAS = {
  rodilla_derecha: {
    label: 'Rodilla Derecha',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['right_hip', 'right_knee', 'right_ankle'],
    espejo: ['left_hip', 'left_knee', 'left_ankle']
  },
  rodilla_izquierda: {
    label: 'Rodilla Izquierda',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['left_hip', 'left_knee', 'left_ankle'],
    espejo: ['right_hip', 'right_knee', 'right_ankle']
  },
  codo_derecho: {
    label: 'Codo Derecho',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['right_shoulder', 'right_elbow', 'right_wrist'],
    espejo: ['left_shoulder', 'left_elbow', 'left_wrist']
  },
  codo_izquierdo: {
    label: 'Codo Izquierdo',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['left_shoulder', 'left_elbow', 'left_wrist'],
    espejo: ['right_shoulder', 'right_elbow', 'right_wrist']
  },
  hombro_derecho: {
    label: 'Hombro Derecho (Elevación / Abducción)',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['right_hip', 'right_shoulder', 'right_elbow'],
    espejo: ['left_hip', 'left_shoulder', 'left_elbow']
  },
  hombro_izquierdo: {
    label: 'Hombro Izquierdo (Elevación / Abducción)',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['left_hip', 'left_shoulder', 'left_elbow'],
    espejo: ['right_hip', 'right_shoulder', 'right_elbow']
  },
  cadera_derecha: {
    label: 'Cadera Derecha (Flexión Tronco-Muslo)',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['right_shoulder', 'right_hip', 'right_knee'],
    espejo: ['left_shoulder', 'left_hip', 'left_knee']
  },
  cadera_izquierda: {
    label: 'Cadera Izquierda (Flexión Tronco-Muslo)',
    tipoMedicion: 'angulo_3_puntos',
    puntos: ['left_shoulder', 'left_hip', 'left_knee'],
    espejo: ['right_shoulder', 'right_hip', 'right_knee']
  },
  espalda_derecha: {
    label: 'Tronco / Espalda (Inclinación Vertical 3D)',
    tipoMedicion: 'inclinacion_tronco',
    puntos: ['right_shoulder', 'right_hip'],
    espejo: ['left_shoulder', 'left_hip']
  },
  espalda_izquierda: {
    label: 'Tronco / Espalda Izq (Inclinación Vertical 3D)',
    tipoMedicion: 'inclinacion_tronco',
    puntos: ['left_shoulder', 'left_hip'],
    espejo: ['right_shoulder', 'right_hip']
  }
};

/**
 * Plantillas clínicas preconfiguradas en 1 clic para el Constructor No-Code del Fisioterapeuta.
 */
export const PLANTILLAS_CLINICAS_IA = {
  sentadilla_terapeutica: {
    nombre: 'Sentadilla Terapéutica 3D (Control Rodilla + Tronco)',
    descripcionBreve: 'Cuenta flexo-extensiones de rodilla vigilando que el tronco no se incline en exceso.',
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Flexión de Rodilla',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [155, 180],
      rangoObjetivo: [75, 110],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Inclinación del Tronco',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 38],
        mensajeError: 'Mantén el pecho erguido, no inclines tanto el tronco'
      }
    ]
  },
  extension_rodilla_sedestacion: {
    nombre: 'Extensión de Rodilla en Silla (Cuádriceps / LCA)',
    descripcionBreve: 'Parte con rodilla a 90º sentado y extiende hasta casi 180º manteniendo arriba.',
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Extensión de Rodilla',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [70, 108],
      rangoObjetivo: [152, 180],
      tiempoMantenerMs: 500,
      permitirEspejo: true
    },
    reglasSeguridad: []
  },
  curl_flexion_codo: {
    nombre: 'Flexo-Extensión de Codo (Bíceps / Rehabilitación Codo)',
    descripcionBreve: 'Brazo estirado -> flexión completa controlando que el hombro no compense.',
    reglaMotora: {
      articulacion: 'codo_derecho',
      nombreLegible: 'Flexión de Codo',
      puntos: ['right_shoulder', 'right_elbow', 'right_wrist'],
      rangoReposo: [148, 180],
      rangoObjetivo: [35, 72],
      tiempoMantenerMs: 300,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'hombro_derecho',
        nombreLegible: 'Estabilidad de Hombro',
        puntos: ['right_hip', 'right_shoulder', 'right_elbow'],
        rangoCorrecto: [0, 35],
        mensajeError: 'Pega el codo al costado, no adelantes el hombro'
      }
    ]
  },
  abduccion_elevacion_hombro: {
    nombre: 'Abducción / Elevación de Hombro a 90º–120º',
    descripcionBreve: 'Brazo pegado al cuerpo -> elevación controlada sin ladear la columna.',
    reglaMotora: {
      articulacion: 'hombro_derecho',
      nombreLegible: 'Elevación de Hombro',
      puntos: ['right_hip', 'right_shoulder', 'right_elbow'],
      rangoReposo: [5, 35],
      rangoObjetivo: [82, 125],
      tiempoMantenerMs: 450,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Columna Vertical',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 18],
        mensajeError: 'No inclines el tronco para ayudar al hombro'
      }
    ]
  }
};

/**
 * Convierte tanto el formato antiguo v1 (array de rangos estáticos) como el nuevo v2
 * en una estructura uniforme sin romper ejercicios históricos de la base de datos.
 */
export function normalizarEsquemaReglas(reglasPostura) {
  if (!reglasPostura) {
    return { version: 2, reglaMotora: null, reglasSeguridad: [] };
  }

  if (Array.isArray(reglasPostura)) {
    return {
      version: 1,
      reglaMotora: null,
      reglasSeguridad: reglasPostura
    };
  }

  if (typeof reglasPostura === 'object') {
    return {
      version: 2,
      reglaMotora: reglasPostura.reglaMotora || null,
      reglasSeguridad: Array.isArray(reglasPostura.reglasSeguridad)
        ? reglasPostura.reglasSeguridad
        : []
    };
  }

  return { version: 2, reglaMotora: null, reglasSeguridad: [] };
}

function esReglaTronco(articulacion = '', puntos = []) {
  return (
    articulacion.includes('espalda') ||
    articulacion.includes('inclinacion') ||
    puntos.length === 2
  );
}

function resolverKeypointsRegla(keypoints, regla, { minScore = 0.42, ladoPrevio = null } = {}) {
  const dict = ARTICULACIONES_BIOMECANICAS[regla.articulacion];
  const nombresPrimarios = regla.puntos || dict?.puntos || [];
  const nombresEspejo = dict?.espejo || null;

  const buscarGrupo = (nombres) => {
    if (!nombres || nombres.length === 0) return null;
    const encontrados = nombres.map((n) => keypoints.find((k) => k.name === n));
    if (encontrados.some((k) => !k || (typeof k.score === 'number' && k.score < minScore))) {
      return null;
    }

    const scores = encontrados.map((k) => (typeof k.score === 'number' ? k.score : 1));
    const scoreMedio = scores.reduce((acc, s) => acc + s, 0) / scores.length;
    const scoreMin = Math.min(...scores);
    // Penaliza de inmediato si cualquier articulación individual (ej. rodilla trasera) empieza a ocultarse
    const scoreEfectivo = 0.5 * scoreMedio + 0.5 * scoreMin;

    // En worldLandmarks de MediaPipe (metros centrados en pelvis), Z negativo = más cerca de la cámara
    const puntosConZ = encontrados.filter((k) => k.world && typeof k.world.z === 'number');
    const zMedioRaw =
      puntosConZ.length > 0
        ? puntosConZ.reduce((acc, k) => acc + k.world.z, 0) / puntosConZ.length
        : 0;
    const zMedio = Math.max(-0.6, Math.min(0.6, zMedioRaw));

    // Combina visibilidad y cercanía física real a cámara (-zMedio) para no medir nunca la extremidad tapada detrás
    const indiceCalidad = scoreEfectivo + -zMedio * 1.4;

    return { puntos: encontrados, nombres, scoreMedio, scoreMin, zMedio, indiceCalidad };
  };

  const gPrimario = buscarGrupo(nombresPrimarios);
  if (regla.permitirEspejo === false || !nombresEspejo) {
    return gPrimario ? { ...gPrimario, lado: 'primario' } : null;
  }

  const gEspejo = buscarGrupo(nombresEspejo);
  if (gPrimario && gEspejo) {
    const HISTERESIS = 0.045;
    const calPrim = gPrimario.indiceCalidad + (ladoPrevio === 'primario' ? HISTERESIS : 0);
    const calEsp = gEspejo.indiceCalidad + (ladoPrevio === 'espejo' ? HISTERESIS : 0);

    return calEsp > calPrim
      ? { ...gEspejo, lado: 'espejo' }
      : { ...gPrimario, lado: 'primario' };
  }

  if (gPrimario) return { ...gPrimario, lado: 'primario' };
  if (gEspejo) return { ...gEspejo, lado: 'espejo' };
  return null;
}

function medirRegla(keypoints, regla, ladosActivosMap = null, claveRegla = '') {
  const ladoPrevio = ladosActivosMap && claveRegla ? ladosActivosMap.get(claveRegla) || null : null;
  const grupo = resolverKeypointsRegla(keypoints, regla, { ladoPrevio });
  if (!grupo) return null;

  const cambioDeLado = Boolean(ladoPrevio && ladoPrevio !== grupo.lado);
  if (ladosActivosMap && claveRegla) {
    ladosActivosMap.set(claveRegla, grupo.lado);
  }

  const tronco = esReglaTronco(regla.articulacion, grupo.nombres);
  if (tronco) {
    const angulo = calculateIncline3D(grupo.puntos[0], grupo.puntos[1]);
    return {
      angulo,
      esTronco: true,
      lado: grupo.lado,
      cambioDeLado,
      nombresActivos: [grupo.nombres[0], grupo.nombres[1], 'vertical'],
      verticeName: grupo.nombres[1]
    };
  }

  const angulo = calculateAngle3D(grupo.puntos[0], grupo.puntos[1], grupo.puntos[2]);
  return {
    angulo,
    esTronco: false,
    lado: grupo.lado,
    cambioDeLado,
    nombresActivos: [grupo.nombres[0], grupo.nombres[1], grupo.nombres[2]],
    verticeName: grupo.nombres[1]
  };
}

function dentroDeRango(valor, [min, max], margen = 0) {
  return valor >= min - margen && valor <= max + margen;
}

/**
 * Máquina de Estados Finitos Biomecánica para conteo automático de repeticiones,
 * series, descansos, detección de compensaciones y telemetría ROM.
 */
export class BiomechanicalSessionEngine {
  constructor({
    reglasPostura,
    seriesObjetivo = 3,
    repeticionesObjetivo = 10,
    descansoSegundos = 30
  } = {}) {
    this.esquema = normalizarEsquemaReglas(reglasPostura);
    this.seriesObjetivo = Math.max(1, Number(seriesObjetivo) || 3);
    this.repeticionesObjetivo = Math.max(1, Number(repeticionesObjetivo) || 10);
    this.descansoSegundos = Math.max(0, Number(descansoSegundos) || 30);

    this.reset();
  }

  reset() {
    this.fase = this.esquema.reglaMotora ? 'CALIBRANDO' : 'MONITOR_POSTURAL';
    this.serieActual = 1;
    this.seriesCompletadas = 0;
    this.repsEnSerieActual = 0;
    this.repeticionesValidas = 0;
    this.repeticionesIncorrectas = 0;

    this.anguloActual = null;
    this.ultimoAnguloContinuo = null;
    this.anguloMinAlcanzado = null;
    this.anguloMaxAlcanzado = null;
    this.ladosActivos = new Map();

    this.framesEvaluados = 0;
    this.framesPosturaCorrecta = 0;

    this.inicioEnObjetivoMs = null;
    this.compensacionEnRepActual = false;
    this.finDescansoMs = null;
    this.inicioSesionMs = null;
    this.ultimoTimestampMs = null;
  }

  saltarDescanso() {
    if (this.fase === 'DESCANSO_SERIE') {
      this.fase = 'EN_REPOSO';
      this.finDescansoMs = null;
    }
  }

  getResumenFinal() {
    const duracionSegundos =
      this.inicioSesionMs !== null && this.ultimoTimestampMs !== null
        ? Math.max(1, Math.round((this.ultimoTimestampMs - this.inicioSesionMs) / 1000))
        : 0;

    const precisionPosturalPct =
      this.framesEvaluados > 0
        ? Number(((this.framesPosturaCorrecta / this.framesEvaluados) * 100).toFixed(1))
        : null;

    return {
      seriesCompletadas: this.seriesCompletadas,
      repeticionesValidas: this.repeticionesValidas,
      repeticionesIncorrectas: this.repeticionesIncorrectas,
      anguloMinAlcanzado:
        this.anguloMinAlcanzado !== null ? Number(this.anguloMinAlcanzado.toFixed(1)) : null,
      anguloMaxAlcanzado:
        this.anguloMaxAlcanzado !== null ? Number(this.anguloMaxAlcanzado.toFixed(1)) : null,
      precisionPosturalPct,
      duracionSegundos
    };
  }

  update(keypoints, timestampMs = performance.now()) {
    if (this.inicioSesionMs === null) {
      this.inicioSesionMs = timestampMs;
    }
    this.ultimoTimestampMs = timestampMs;

    const guiasDibujo = [];
    const erroresSeguridad = [];
    let seguridadOk = true;

    // 1. Si estamos en descanso entre series, actualizar cuenta atrás
    if (this.fase === 'DESCANSO_SERIE') {
      const restanteSegs = Math.max(0, Math.ceil((this.finDescansoMs - timestampMs) / 1000));
      if (restanteSegs <= 0) {
        this.fase = 'EN_REPOSO';
        this.finDescansoMs = null;
      } else {
        return {
          fase: this.fase,
          esCorrecto: true,
          mensaje: `Descanso entre series: ${restanteSegs}s`,
          descansoRestanteSegs: restanteSegs,
          guiasDibujo,
          ...this._snapshotEstado()
        };
      }
    }

    if (this.fase === 'SESION_COMPLETADA') {
      return {
        fase: this.fase,
        esCorrecto: true,
        mensaje: '¡Objetivo de series y repeticiones completado!',
        descansoRestanteSegs: 0,
        guiasDibujo,
        ...this._snapshotEstado()
      };
    }

    if (!Array.isArray(keypoints) || keypoints.length === 0) {
      return {
        fase: this.fase,
        esCorrecto: true,
        mensaje: 'Colócate frente a la cámara de cuerpo visible',
        descansoRestanteSegs: 0,
        guiasDibujo,
        ...this._snapshotEstado()
      };
    }

    // 2. Evaluar todas las Reglas Posturales de Seguridad (o reglas v1 clásicas)
    for (let idx = 0; idx < this.esquema.reglasSeguridad.length; idx += 1) {
      const reglaSeg = this.esquema.reglasSeguridad[idx];
      const med = medirRegla(keypoints, reglaSeg, this.ladosActivos, `seg_${idx}`);
      if (med) {
        const [minS, maxS] = reglaSeg.rangoCorrecto;
        const cumple = med.angulo >= minS && med.angulo <= maxS;

        if (!cumple) {
          seguridadOk = false;
          erroresSeguridad.push(reglaSeg.mensajeError || 'Corrige la alineación postural');
        }

        // Si no hay regla motora (modo v1 clásico), registramos también ROM sobre la primera regla
        if (!this.esquema.reglaMotora && guiasDibujo.length === 0) {
          this._registrarRom(med.angulo);
          this.anguloActual = Math.round(med.angulo);
        }

        guiasDibujo.push({
          tipo: 'seguridad',
          nombresActivos: med.nombresActivos,
          verticeName: med.verticeName,
          anguloRedondeado: Math.round(med.angulo),
          rangoObjetivo: reglaSeg.rangoCorrecto,
          enRangoGuia: cumple,
          cumple
        });
      }
    }

    // Modo v1 sin regla motora (solo semáforo postural continuo)
    if (!this.esquema.reglaMotora) {
      if (guiasDibujo.length > 0) {
        this.framesEvaluados += 1;
        if (seguridadOk) this.framesPosturaCorrecta += 1;
      }

      return {
        fase: 'MONITOR_POSTURAL',
        esCorrecto: seguridadOk,
        mensaje: !seguridadOk
          ? erroresSeguridad[0]
          : guiasDibujo.length > 0
            ? '¡Postura Correcta!'
            : 'Asegúrate de que se vean las articulaciones en cámara',
        descansoRestanteSegs: 0,
        guiasDibujo,
        ...this._snapshotEstado()
      };
    }

    // 3. Evaluar Regla Motora (Conteo de Repeticiones y Series con FSM)
    const motora = this.esquema.reglaMotora;
    const medMotora = medirRegla(keypoints, motora, this.ladosActivos, 'motora');

    if (!medMotora) {
      return {
        fase: this.fase,
        esCorrecto: seguridadOk,
        mensaje: `Encuadra bien: ${motora.nombreLegible || 'articulación principal'}`,
        descansoRestanteSegs: 0,
        guiasDibujo,
        ...this._snapshotEstado()
      };
    }

    // Suavizado de relevo bilateral (1 fotograma) cuando el paciente cruza el plano frontal y cambia de extremidad activa
    let ang = medMotora.angulo;
    if (
      medMotora.cambioDeLado &&
      this.ultimoAnguloContinuo !== null &&
      Math.abs(ang - this.ultimoAnguloContinuo) <= 14
    ) {
      ang = 0.5 * this.ultimoAnguloContinuo + 0.5 * ang;
    }
    this.ultimoAnguloContinuo = ang;
    this.anguloActual = Math.round(ang);
    this._registrarRom(ang);

    this.framesEvaluados += 1;
    if (seguridadOk) {
      this.framesPosturaCorrecta += 1;
    }

    const enReposo = dentroDeRango(ang, motora.rangoReposo, 5);
    const enObjetivo = dentroDeRango(ang, motora.rangoObjetivo, 3);
    const tiempoHold = Number(motora.tiempoMantenerMs ?? 300);

    let mensajeGuiado = '';

    switch (this.fase) {
      case 'CALIBRANDO': {
        if (enReposo) {
          this.fase = 'EN_REPOSO';
          mensajeGuiado = 'Posición inicial lista. Inicia la repetición';
        } else {
          mensajeGuiado = `Colócate en posición inicial (${motora.rangoReposo[0]}º–${motora.rangoReposo[1]}º)`;
        }
        break;
      }

      case 'EN_REPOSO': {
        if (!enReposo) {
          this.fase = 'EN_MOVIMIENTO';
          this.compensacionEnRepActual = !seguridadOk;
          if (enObjetivo) {
            this.fase = 'EN_OBJETIVO';
            this.inicioEnObjetivoMs = timestampMs;
            mensajeGuiado = '¡Mantén la posición objetivo!';
          } else {
            mensajeGuiado = `Avanza hacia ${motora.rangoObjetivo[0]}º–${motora.rangoObjetivo[1]}º`;
          }
        } else {
          mensajeGuiado = 'Listo: inicia el movimiento';
        }
        break;
      }

      case 'EN_MOVIMIENTO': {
        if (!seguridadOk) {
          this.compensacionEnRepActual = true;
        }
        if (enObjetivo) {
          this.fase = 'EN_OBJETIVO';
          this.inicioEnObjetivoMs = timestampMs;
          if (tiempoHold <= 0) {
            this.fase = 'FASE_RETORNO';
            mensajeGuiado = '¡Objetivo alcanzado! Regresa con control';
          } else {
            mensajeGuiado = '¡Mantén ahí un instante!';
          }
        } else if (enReposo) {
          // Abortó el recorrido sin llegar al ángulo objetivo
          this.fase = 'EN_REPOSO';
          this.compensacionEnRepActual = false;
          mensajeGuiado = `Recorrido incompleto: llega hasta ${motora.rangoObjetivo[0]}º–${motora.rangoObjetivo[1]}º`;
        } else {
          mensajeGuiado = `Continúa hacia ${motora.rangoObjetivo[0]}º–${motora.rangoObjetivo[1]}º`;
        }
        break;
      }

      case 'EN_OBJETIVO': {
        if (!seguridadOk) {
          this.compensacionEnRepActual = true;
        }
        const mantenidoMs = timestampMs - (this.inicioEnObjetivoMs ?? timestampMs);
        if (mantenidoMs >= tiempoHold) {
          this.fase = 'FASE_RETORNO';
          mensajeGuiado = '¡Bien! Vuelve despacio a la posición inicial';
        } else if (!dentroDeRango(ang, motora.rangoObjetivo, 8)) {
          this.fase = 'EN_MOVIMIENTO';
          this.inicioEnObjetivoMs = null;
          mensajeGuiado = 'Mantén un poco más en el rango objetivo';
        } else {
          mensajeGuiado = '¡Aguanta la posición!';
        }
        break;
      }

      case 'FASE_RETORNO': {
        if (!seguridadOk) {
          this.compensacionEnRepActual = true;
        }
        if (enReposo) {
          // ¡Repetición completada!
          if (this.compensacionEnRepActual) {
            this.repeticionesIncorrectas += 1;
            mensajeGuiado = 'Repetición completada con compensación postural';
          } else {
            this.repeticionesValidas += 1;
            mensajeGuiado = '¡Repetición válida!';
          }

          this.repsEnSerieActual += 1;
          this.compensacionEnRepActual = false;
          this.inicioEnObjetivoMs = null;

          if (this.repsEnSerieActual >= this.repeticionesObjetivo) {
            this.seriesCompletadas += 1;
            this.repsEnSerieActual = 0;

            if (this.seriesCompletadas >= this.seriesObjetivo) {
              this.fase = 'SESION_COMPLETADA';
              mensajeGuiado = '¡Rutina completada! Excelente trabajo';
            } else {
              this.serieActual += 1;
              if (this.descansoSegundos > 0) {
                this.fase = 'DESCANSO_SERIE';
                this.finDescansoMs = timestampMs + this.descansoSegundos * 1000;
                mensajeGuiado = `¡Serie ${this.seriesCompletadas} terminada! Descansa ${this.descansoSegundos}s`;
              } else {
                this.fase = 'EN_REPOSO';
                mensajeGuiado = `¡Serie ${this.seriesCompletadas} terminada! Vamos a por la siguiente`;
              }
            }
          } else {
            this.fase = 'EN_REPOSO';
          }
        } else {
          mensajeGuiado = 'Regresa con control al punto de partida';
        }
        break;
      }

      default:
        break;
    }

    const rangoGuiaVisual =
      this.fase === 'FASE_RETORNO' || this.fase === 'CALIBRANDO'
        ? motora.rangoReposo
        : motora.rangoObjetivo;

    guiasDibujo.unshift({
      tipo: 'motora',
      nombresActivos: medMotora.nombresActivos,
      verticeName: medMotora.verticeName,
      anguloRedondeado: Math.round(ang),
      rangoObjetivo: rangoGuiaVisual,
      enRangoGuia: dentroDeRango(ang, rangoGuiaVisual, 3),
      cumple: seguridadOk
    });

    const mensajeFinal = !seguridadOk ? erroresSeguridad[0] : mensajeGuiado;

    return {
      fase: this.fase,
      esCorrecto: seguridadOk,
      mensaje: mensajeFinal,
      descansoRestanteSegs: 0,
      guiasDibujo,
      ...this._snapshotEstado()
    };
  }

  _registrarRom(ang) {
    if (this.anguloMinAlcanzado === null || ang < this.anguloMinAlcanzado) {
      this.anguloMinAlcanzado = ang;
    }
    if (this.anguloMaxAlcanzado === null || ang > this.anguloMaxAlcanzado) {
      this.anguloMaxAlcanzado = ang;
    }
  }

  _snapshotEstado() {
    return {
      serieActual: this.serieActual,
      seriesObjetivo: this.seriesObjetivo,
      seriesCompletadas: this.seriesCompletadas,
      repsEnSerieActual: this.repsEnSerieActual,
      repeticionesObjetivo: this.repeticionesObjetivo,
      repeticionesValidas: this.repeticionesValidas,
      repeticionesIncorrectas: this.repeticionesIncorrectas,
      anguloActual: this.anguloActual,
      ...this.getResumenFinal()
    };
  }
}
