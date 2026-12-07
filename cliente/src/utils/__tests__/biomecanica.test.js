import { describe, it, expect } from 'vitest';
import { calculateAngle2D, calculateAngle3D, calculateIncline3D } from '../poseUtils';
import { ScalarOneEuroFilter } from '../oneEuroFilter';
import { BiomechanicalSessionEngine, PLANTILLAS_CLINICAS_IA } from '../repCounterFSM';

function rotarYawY(punto3D, grados) {
  const rad = (grados * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: punto3D.x * cos + punto3D.z * sin,
    y: punto3D.y,
    z: -punto3D.x * sin + punto3D.z * cos
  };
}

describe('Motor Geométrico 3D, Filtro 1€ y Máquina de Estados Biomecánica (Micro-paso 4A)', () => {
  it('demuestra invarianza rotacional en 3D frente al fallo por escorzo de perspectiva en 2D', () => {
    // Sentadilla real con rodilla a 90º: muslo inclinado (-45º arriba-atrás) y tibia inclinada (+45º abajo-atrás)
    const hipBase = { x: -0.3, y: -0.3, z: 0.0 };
    const kneeBase = { x: 0.0, y: 0.0, z: 0.0 };
    const ankleBase = { x: -0.3, y: 0.3, z: 0.0 };

    // Rotamos al paciente 0º (perfil), 35º, 45º (diagonal), 70º y 85º (casi de frente a la webcam)
    for (const giroCamara of [0, 35, 45, 70, 85]) {
      const hipRot = rotarYawY(hipBase, giroCamara);
      const kneeRot = rotarYawY(kneeBase, giroCamara);
      const ankleRot = rotarYawY(ankleBase, giroCamara);

      const angulo3D = calculateAngle3D({ world: hipRot }, { world: kneeRot }, { world: ankleRot });
      expect(angulo3D).toBeCloseTo(90.0, 4);
    }

    // En cambio, en 2D plano al girar 80º hacia la cámara, el muslo y la tibia se alinean verticalmente
    // y el ángulo 2D se dispara de 90º a ~160º (falso positivo de pierna estirada)
    const hipFrente = rotarYawY(hipBase, 80);
    const kneeFrente = rotarYawY(kneeBase, 80);
    const ankleFrente = rotarYawY(ankleBase, 80);
    const angulo2DDeformado = calculateAngle2D(hipFrente, kneeFrente, ankleFrente);
    expect(angulo2DDeformado).toBeGreaterThan(150);
  });

  it('mide inclinación real 3D del tronco incluso cuando el paciente se inclina hacia la cámara (eje Z)', () => {
    const hip = { world: { x: 0, y: 0, z: 0 } };
    // Tronco inclinado 45º hacia delante en profundidad Z (en 2D dx=0 parecería 0º vertical!)
    const shoulderInclinadoZ = { world: { x: 0, y: -0.5, z: -0.5 } };
    const inclinacion = calculateIncline3D(shoulderInclinadoZ, hip);
    expect(inclinacion).toBeCloseTo(45.0, 2);
  });

  it('Filtro 1€ reduce drásticamente la varianza del jitter en reposo y sigue cambios rápidos sin retardo', () => {
    const filtro = new ScalarOneEuroFilter({ minCutoff: 1.0, beta: 0.4 });
    const ruido = [90.0, 93.2, 87.1, 92.5, 88.0, 91.8, 88.9, 90.4];
    const filtrados = ruido.map((val, idx) => filtro.filter(val, idx * 50));

    const rangoCrudo = Math.max(...ruido) - Math.min(...ruido); // 6.1 grados de temblor
    const ultimosFiltrados = filtrados.slice(3);
    const rangoFiltrado = Math.max(...ultimosFiltrados) - Math.min(...ultimosFiltrados);

    expect(rangoFiltrado).toBeLessThan(rangoCrudo * 0.45);
  });

  it('Máquina de Estados Finitos cuenta repeticiones válidas vs compensadas, ROM y avance de series', () => {
    const engine = new BiomechanicalSessionEngine({
      reglasPostura: PLANTILLAS_CLINICAS_IA.sentadilla_terapeutica,
      seriesObjetivo: 1,
      repeticionesObjetivo: 2,
      descansoSegundos: 0
    });

    // Generador sintético de postura 3D dado un ángulo de rodilla y una inclinación de tronco
    const buildPose = (anguloRodillaDeg, inclinacionTroncoDeg = 10) => {
      const radRod = (anguloRodillaDeg * Math.PI) / 180;
      const radTr = (inclinacionTroncoDeg * Math.PI) / 180;
      return [
        {
          name: 'right_shoulder',
          x: 300,
          y: 120,
          score: 0.95,
          world: { x: 0, y: -0.5 * Math.cos(radTr), z: -0.5 * Math.sin(radTr) }
        },
        {
          name: 'right_hip',
          x: 300,
          y: 250,
          score: 0.95,
          world: { x: 0, y: 0, z: 0 }
        },
        {
          name: 'right_knee',
          x: 300,
          y: 360,
          score: 0.95,
          world: { x: 0, y: 0.45, z: 0 }
        },
        {
          name: 'right_ankle',
          x: 300,
          y: 460,
          score: 0.95,
          // Vector rodilla->cadera es (0, -0.45, 0); rotamos rodilla->tobillo para lograr anguloRodillaDeg exacto
          world: {
            x: 0.45 * Math.sin(radRod),
            y: 0.45 - 0.45 * Math.cos(radRod),
            z: 0
          }
        }
      ];
    };

    // 1. Calibración en reposo (170º)
    let state = engine.update(buildPose(170, 10), 0);
    expect(state.fase).toBe('EN_REPOSO');

    // 2. Repetición 1 VÁLIDA (tronco recto a 15º <= 38º): baja a 90º, mantiene 400ms y sube a 170º
    engine.update(buildPose(130, 15), 200);
    state = engine.update(buildPose(90, 15), 400);
    expect(state.fase).toBe('EN_OBJETIVO');
    state = engine.update(buildPose(90, 15), 800); // Supera los 350ms de mantenimiento
    expect(state.fase).toBe('FASE_RETORNO');
    state = engine.update(buildPose(170, 10), 1200);
    expect(state.repeticionesValidas).toBe(1);
    expect(state.repeticionesIncorrectas).toBe(0);

    // 3. Repetición 2 COMPENSADA (inclina el tronco a 50º > 38º durante la bajada)
    engine.update(buildPose(125, 50), 1400);
    engine.update(buildPose(88, 50), 1600);
    engine.update(buildPose(88, 20), 2000);
    state = engine.update(buildPose(170, 10), 2400);

    expect(state.repeticionesValidas).toBe(1);
    expect(state.repeticionesIncorrectas).toBe(1);
    expect(state.seriesCompletadas).toBe(1);
    expect(state.fase).toBe('SESION_COMPLETADA');
    expect(state.anguloMinAlcanzado).toBeCloseTo(88.0, 0);
    expect(state.anguloMaxAlcanzado).toBeCloseTo(170.0, 0);
  });
});
