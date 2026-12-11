const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');

require('../4_infrastructure/database/env');
const db = require('../4_infrastructure/database/db');
const { EjercicioBiblioteca, Categoria } = require('../3_domain/models');

const CDN_BASE = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.0.0/';
const CATALOG_JSON_PATH = path.resolve(
  __dirname,
  '../4_infrastructure/database/seeds/workoutFreeVideosCatalog.json'
);

const MAPA_CATEGORIAS_CLINICAS = {
  chest: 'Pecho',
  shoulders: 'Hombros',
  upperBack: 'Espalda y Dorsal',
  lats: 'Espalda y Dorsal',
  traps: 'Espalda y Dorsal',
  biceps: 'Brazos y Antebrazo',
  triceps: 'Brazos y Antebrazo',
  forearm: 'Brazos y Antebrazo',
  abs: 'Core y Zona Lumbar',
  obliques: 'Core y Zona Lumbar',
  lowerBack: 'Core y Zona Lumbar',
  quads: 'Pierna y Glúteo',
  hamstrings: 'Pierna y Glúteo',
  glutes: 'Pierna y Glúteo',
  calves: 'Pierna y Glúteo',
  adductors: 'Pierna y Glúteo',
  abductors: 'Pierna y Glúteo',
  hipFlexors: 'Movilidad y Liberación',
  itBand: 'Movilidad y Liberación',
  plantar: 'Movilidad y Liberación',
  palmar: 'Movilidad y Liberación',
  neck: 'Movilidad y Liberación'
};

const NOMBRES_ESPANOL_PULIDOS = {
  'cradle-walk': 'Marcha con abrazo de rodilla (Movilidad de cadera)',
  'barbell-hip-thrust': 'Puente de glúteo con barra (Hip Thrust)',
  superman: 'Extensión lumbar Superman en suelo'
};

const TRADUCCION_NIVEL = {
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  advanced: 'Avanzado'
};

const TRADUCCION_ARTICULACION = {
  shoulder: 'hombro',
  elbow: 'codo',
  wrist: 'muñeca',
  lowerBack: 'zona lumbar',
  hip: 'cadera',
  knee: 'rodilla',
  ankle: 'tobillo',
  neck: 'cervicales'
};

/**
 * Reglas biomecánicas 3D v2 preconfiguradas de fábrica para ejercicios clave del catálogo oficial.
 * Permiten contar repeticiones, series, ROM y compensaciones desde el primer minuto sin configuración manual.
 */
const REGLAS_IA_3D_POR_SLUG = {
  'barbell-back-squat': {
    version: 2,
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
        rangoCorrecto: [0, 40],
        mensajeError: 'Mantén el pecho erguido, evita inclinar el tronco en exceso'
      }
    ]
  },
  'machine-hack-squat': {
    version: 2,
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Flexión de Rodilla',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [155, 180],
      rangoObjetivo: [75, 112],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: []
  },
  'exercise-ball-wall-squat': {
    version: 2,
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Sentadilla Terapéutica en Pared',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [155, 180],
      rangoObjetivo: [80, 115],
      tiempoMantenerMs: 450,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Espalda Vertical sobre Fitball',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 24],
        mensajeError: 'Mantén la espalda vertical apoyada sobre el balón'
      }
    ]
  },
  'deep-squat-prying': {
    version: 2,
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Sentadilla Profunda de Movilidad',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [155, 180],
      rangoObjetivo: [55, 100],
      tiempoMantenerMs: 600,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Control Torácico',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 42],
        mensajeError: 'Abre el pecho y evita redondear la espalda'
      }
    ]
  },
  'alternating-lateral-lunge-with-overhead-reach': {
    version: 2,
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Flexión en Zancada Lateral',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [155, 180],
      rangoObjetivo: [80, 118],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Control del Tronco',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 42],
        mensajeError: 'Evita desplomar el tronco hacia delante'
      }
    ]
  },
  'seated-leg-curl': {
    version: 2,
    reglaMotora: {
      articulacion: 'rodilla_derecha',
      nombreLegible: 'Flexión Isquiosural en Sedestación',
      puntos: ['right_hip', 'right_knee', 'right_ankle'],
      rangoReposo: [148, 180],
      rangoObjetivo: [70, 108],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: []
  },
  'stiff-leg-deadlift': {
    version: 2,
    reglaMotora: {
      articulacion: 'cadera_derecha',
      nombreLegible: 'Bisagra de Cadera',
      puntos: ['right_shoulder', 'right_hip', 'right_knee'],
      rangoReposo: [155, 180],
      rangoObjetivo: [75, 115],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: []
  },
  'good-mornings': {
    version: 2,
    reglaMotora: {
      articulacion: 'cadera_derecha',
      nombreLegible: 'Flexión Controlada de Cadera',
      puntos: ['right_shoulder', 'right_hip', 'right_knee'],
      rangoReposo: [155, 180],
      rangoObjetivo: [80, 118],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: []
  },
  'dumbbell-lateral-raise': {
    version: 2,
    reglaMotora: {
      articulacion: 'hombro_derecho',
      nombreLegible: 'Abducción de Hombro',
      puntos: ['right_hip', 'right_shoulder', 'right_elbow'],
      rangoReposo: [5, 35],
      rangoObjetivo: [78, 115],
      tiempoMantenerMs: 400,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Columna Vertical',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 18],
        mensajeError: 'No inclines el tronco para impulsar el peso'
      }
    ]
  },
  'military-press': {
    version: 2,
    reglaMotora: {
      articulacion: 'hombro_derecho',
      nombreLegible: 'Empuje Vertical de Hombro',
      puntos: ['right_hip', 'right_shoulder', 'right_elbow'],
      rangoReposo: [45, 95],
      rangoObjetivo: [142, 180],
      tiempoMantenerMs: 300,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Estabilidad Lumbar',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 20],
        mensajeError: 'Activa el abdomen, no arquees la espalda hacia atrás'
      }
    ]
  },
  'standing-barbell-curl': {
    version: 2,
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
        mensajeError: 'Mantén los codos pegados a las costillas sin adelantar el hombro'
      },
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Control Antibalanceo',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 18],
        mensajeError: 'Evita balancear el tronco para subir la carga'
      }
    ]
  },
  'incline-dumbbell-curl': {
    version: 2,
    reglaMotora: {
      articulacion: 'codo_derecho',
      nombreLegible: 'Flexión de Codo',
      puntos: ['right_shoulder', 'right_elbow', 'right_wrist'],
      rangoReposo: [145, 180],
      rangoObjetivo: [35, 75],
      tiempoMantenerMs: 300,
      permitirEspejo: true
    },
    reglasSeguridad: []
  },
  'reverse-grip-barbell-curl': {
    version: 2,
    reglaMotora: {
      articulacion: 'codo_derecho',
      nombreLegible: 'Flexión Pronada de Codo',
      puntos: ['right_shoulder', 'right_elbow', 'right_wrist'],
      rangoReposo: [148, 180],
      rangoObjetivo: [40, 78],
      tiempoMantenerMs: 300,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Tronco Estable',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 18],
        mensajeError: 'No balancees la espalda al flexionar los codos'
      }
    ]
  },
  'lat-pull-down': {
    version: 2,
    reglaMotora: {
      articulacion: 'codo_derecho',
      nombreLegible: 'Tracción Vertical de Brazos',
      puntos: ['right_shoulder', 'right_elbow', 'right_wrist'],
      rangoReposo: [145, 180],
      rangoObjetivo: [50, 95],
      tiempoMantenerMs: 350,
      permitirEspejo: true
    },
    reglasSeguridad: [
      {
        articulacion: 'espalda_derecha',
        nombreLegible: 'Control de Inclinación',
        puntos: ['right_shoulder', 'right_hip'],
        rangoCorrecto: [0, 28],
        mensajeError: 'No te tumbes hacia atrás para tirar de la barra'
      }
    ]
  }
};

function construirDescripcionClinica(item) {
  const cuesEs = item.translations?.es?.cues || item.cues || [];
  const nivelEs = TRADUCCION_NIVEL[item.level] || 'General';
  const articulaciones = (item.jointStress || [])
    .map((j) => TRADUCCION_ARTICULACION[j] || j)
    .filter(Boolean);

  const cabecera =
    articulaciones.length > 0
      ? `Nivel ${nivelEs} · Atención articular: ${articulaciones.join(', ')}.`
      : `Nivel ${nivelEs} · Control postural sin sobrecarga articular directa.`;

  const pasos = cuesEs.map((c, i) => `${i + 1}) ${c}.`).join(' ');
  return `${cabecera} Técnica: ${pasos}`.trim();
}

async function seedCatalogoOficial({ closeConnection = true } = {}) {
  const raw = fs.readFileSync(CATALOG_JSON_PATH, 'utf8');
  const catalogoFuente = JSON.parse(raw);

  await db.authenticate();

  let eliminadosLegacy = 0;
  let creados = 0;
  let actualizados = 0;
  let conIa3D = 0;

  await db.transaction(async (t) => {
    // 1. Retirar únicamente los GIFs antiguos en inglés de ExerciseDB v1 (fisioterapeutaId: null y URL omercotkd),
    // respetando al 100% cualquier ejercicio personal creado por fisioterapeutas o ejercicios oficiales propios del Admin.
    eliminadosLegacy = await EjercicioBiblioteca.destroy({
      where: {
        fisioterapeutaId: null,
        videoUrl: { [Op.like]: '%omercotkd/exercises-gifs%' }
      },
      transaction: t
    });

    // 2. Insertar o actualizar de forma idempotente los 57 vídeos MP4 720p en español (Dominio Público CC0-1.0)
    for (const item of catalogoFuente) {
      const nombreCategoria = MAPA_CATEGORIAS_CLINICAS[item.primaryMuscle] || 'General';
      const [categoria] = await Categoria.findOrCreate({
        where: { nombre: nombreCategoria },
        defaults: { nombre: nombreCategoria },
        transaction: t
      });

      const nombreEs =
        NOMBRES_ESPANOL_PULIDOS[item.slug] ||
        item.translations?.es?.name ||
        item.name;
      const videoUrl = `${CDN_BASE}${item.video.path}`;
      const descripcion = construirDescripcionClinica(item);
      const reglasIa = REGLAS_IA_3D_POR_SLUG[item.slug] || null;
      if (reglasIa) conIa3D += 1;

      const existente = await EjercicioBiblioteca.findOne({
        where: {
          fisioterapeutaId: null,
          [Op.or]: [{ videoUrl }, { nombre: nombreEs }]
        },
        transaction: t
      });

      if (existente) {
        await existente.update(
          {
            nombre: nombreEs,
            descripcion,
            videoUrl,
            categoriaId: categoria.id,
            reglasPostura: existente.reglasPostura || reglasIa
          },
          { transaction: t }
        );
        actualizados += 1;
      } else {
        await EjercicioBiblioteca.create(
          {
            nombre: nombreEs,
            descripcion,
            videoUrl,
            categoriaId: categoria.id,
            fisioterapeutaId: null,
            reglasPostura: reglasIa
          },
          { transaction: t }
        );
        creados += 1;
      }
    }

    // 3. Limpiar categorías antiguas que hayan quedado totalmente vacías tras retirar ExerciseDB v1
    const todasCategorias = await Categoria.findAll({ transaction: t });
    for (const cat of todasCategorias) {
      const conteo = await EjercicioBiblioteca.count({
        where: { categoriaId: cat.id },
        transaction: t
      });
      if (conteo === 0) {
        await cat.destroy({ transaction: t });
      }
    }
  });

  console.log('------------------------------------------------------------');
  console.log('Catálogo Oficial FisioFit 2.0 sincronizado (CC0 720p MP4 ES)');
  console.log(`  - GIFs antiguos en inglés retirados: ${eliminadosLegacy}`);
  console.log(`  - Ejercicios oficiales creados:      ${creados}`);
  console.log(`  - Ejercicios oficiales actualizados: ${actualizados}`);
  console.log(`  - Ejercicios con reglas IA 3D listas: ${conIa3D}`);
  console.log('------------------------------------------------------------');

  if (closeConnection) {
    await db.close();
  }
}

if (require.main === module) {
  seedCatalogoOficial().catch((err) => {
    console.error('Error al poblar el catálogo oficial:', err);
    process.exit(1);
  });
}

module.exports = { seedCatalogoOficial };
