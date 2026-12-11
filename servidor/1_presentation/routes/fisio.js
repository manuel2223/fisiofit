const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const fisioMiddleware = require('../middleware/fisioMiddleware');
const validate = require('../middleware/validateMiddleware');
const AsignarRutinaUseCase = require('../../2_application/use_cases/AsignarRutinaUseCase');
const FisioUseCases = require('../../2_application/use_cases/fisio/FisioUseCases');
const AgendaUseCases = require('../../2_application/use_cases/citas/AgendaUseCases');
const FisioRepository = require('../../4_infrastructure/persistence/FisioRepository');
const AgendaRepository = require('../../4_infrastructure/persistence/AgendaRepository');
const { Categoria } = require('../../3_domain/models');
const {
  vincularEmailSchema,
  ejercicioFisioSchema,
  duplicarEjercicioSchema
} = require('../validators/fisioSchemas');
const {
  cambiarEstadoCitaSchema,
  bloqueoAgendaSchema,
  notaSoapSchema
} = require('../validators/agendaSchemas');

function handleFisioError(res, error, fallback = 'Error interno del servidor.') {
  if (error.name === 'AppError') {
    return res.status(error.statusCode).json({ msg: error.message });
  }
  if (error.name === 'SequelizeValidationError') {
    const mensajes = error.errors.map((err) => err.message).join('. ');
    return res.status(400).json({ msg: `Error de validación: ${mensajes}` });
  }
  console.error('Error en /api/fisio:', error);
  return res.status(500).json({ msg: fallback });
}

// === CARTERA DE PACIENTES DEL FISIOTERAPEUTA ===

// GET /api/fisio/pacientes (Solo pacientes de su cartera activa)
router.get('/pacientes', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const pacientes = await FisioRepository.listarMisPacientes(req.usuario.id);
    return res.json(pacientes);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// POST /api/fisio/pacientes/vincular (Alta manual de un paciente en consulta por su email)
router.post(
  '/pacientes/vincular',
  [authMiddleware, fisioMiddleware, validate(vincularEmailSchema)],
  async (req, res) => {
    try {
      const paciente = await FisioUseCases.vincularPacientePorEmail({
        fisioterapeutaId: req.usuario.id,
        emailPaciente: req.body.email,
        ip: req.ip
      });
      return res.status(201).json({
        msg: 'Paciente incorporado a tu cartera clínica.',
        paciente
      });
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// GET /api/fisio/paciente/:id (Protegida por cartera + AuditLog RGPD)
router.get('/paciente/:id', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const paciente = await FisioUseCases.obtenerFichaPaciente({
      fisioterapeutaId: req.usuario.id,
      pacienteId: Number(req.params.id),
      ip: req.ip
    });
    return res.json(paciente);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// GET /api/fisio/paciente/:id/resultados
router.get('/paciente/:id/resultados', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const resultados = await FisioUseCases.obtenerResultadosPaciente({
      fisioterapeutaId: req.usuario.id,
      pacienteId: Number(req.params.id)
    });
    return res.json(resultados);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// GET /api/fisio/paciente/:id/rutinas
router.get('/paciente/:id/rutinas', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const rutinas = await FisioUseCases.obtenerRutinasPaciente({
      fisioterapeutaId: req.usuario.id,
      pacienteId: Number(req.params.id)
    });
    return res.json(rutinas);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// === GESTIÓN DE RUTINAS ===

// POST /api/fisio/rutinas
router.post('/rutinas', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const nuevaRutina = await AsignarRutinaUseCase.execute({
      pacienteId: Number(req.body.pacienteId),
      fisioterapeutaId: req.usuario.id,
      nombreRutina: req.body.nombreRutina,
      descripcion: req.body.descripcion,
      frecuenciaSemanal: req.body.frecuenciaSemanal,
      ejercicios: req.body.ejercicios,
      ip: req.ip
    });
    return res.status(201).json({
      msg: 'Rutina creada y asignada exitosamente.',
      rutina: nuevaRutina
    });
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// DELETE /api/fisio/rutinas/:id
router.delete('/rutinas/:id', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    await FisioUseCases.eliminarRutina({
      fisioterapeutaId: req.usuario.id,
      rutinaId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({ msg: 'Rutina eliminada correctamente.' });
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// === AGENDA Y ESTADÍSTICAS DEL FISIOTERAPEUTA (AISLADAS POR PROFESIONAL) ===

// GET /api/fisio/citas
router.get('/citas', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const citas = await FisioRepository.listarMisCitas(req.usuario.id);
    return res.json(citas);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// PATCH /api/fisio/citas/:id/estado (Cambiar estado: pendiente, confirmada, completada, no_asistio, cancelada)
router.patch(
  '/citas/:id/estado',
  [authMiddleware, fisioMiddleware, validate(cambiarEstadoCitaSchema)],
  async (req, res) => {
    try {
      const cita = await AgendaUseCases.cambiarEstadoCitaPorFisio({
        fisioterapeutaId: req.usuario.id,
        citaId: Number(req.params.id),
        nuevoEstado: req.body.estado,
        motivoCancelacion: req.body.motivoCancelacion,
        ip: req.ip
      });
      return res.json({ msg: 'Estado de la cita actualizado.', cita });
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// PUT /api/fisio/citas/:id/nota-soap (Guardar o actualizar Nota Clínica de Evolución SOAP)
router.put(
  '/citas/:id/nota-soap',
  [authMiddleware, fisioMiddleware, validate(notaSoapSchema)],
  async (req, res) => {
    try {
      const resultado = await AgendaUseCases.guardarNotaSoapCita({
        fisioterapeutaId: req.usuario.id,
        citaId: Number(req.params.id),
        ...req.body,
        ip: req.ip
      });
      return res.json({
        msg: 'Nota clínica SOAP guardada correctamente.',
        ...resultado
      });
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// GET /api/fisio/paciente/:id/notas-soap (Historial clínico SOAP del paciente)
router.get('/paciente/:id/notas-soap', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const notas = await AgendaUseCases.obtenerHistorialSoapPaciente({
      fisioterapeutaId: req.usuario.id,
      pacienteId: Number(req.params.id),
      ip: req.ip
    });
    return res.json(notas);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// === BLOQUEOS PUNTUALES DE AGENDA (VACACIONES / AUSENCIAS) ===

// GET /api/fisio/bloqueos
router.get('/bloqueos', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const bloqueos = await AgendaRepository.listarBloqueosDeFisio(req.usuario.id);
    return res.json(bloqueos);
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// POST /api/fisio/bloqueos
router.post(
  '/bloqueos',
  [authMiddleware, fisioMiddleware, validate(bloqueoAgendaSchema)],
  async (req, res) => {
    try {
      const bloqueo = await AgendaUseCases.crearBloqueoAgenda({
        actorId: req.usuario.id,
        actorRol: 'fisioterapeuta',
        ...req.body,
        ip: req.ip
      });
      return res.status(201).json({ msg: 'Ausencia registrada en tu agenda.', bloqueo });
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// DELETE /api/fisio/bloqueos/:id
router.delete('/bloqueos/:id', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    await AgendaUseCases.eliminarBloqueoAgenda({
      actorId: req.usuario.id,
      actorRol: 'fisioterapeuta',
      bloqueoId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({ msg: 'Bloqueo eliminado de tu agenda.' });
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// GET /api/fisio/stats
router.get('/stats', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const stats = await FisioRepository.calcularMisStats(req.usuario.id);
    return res.json(stats);
  } catch (error) {
    return handleFisioError(res, error, 'Error al calcular estadísticas.');
  }
});

// GET /api/fisio/alertas (Bandeja de alertas clínicas EVA >= 7 de la cartera del fisio)
router.get('/alertas', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const alertas = await FisioUseCases.listarMisAlertas({
      fisioterapeutaId: req.usuario.id,
      incluirRevisadas: req.query.incluirRevisadas === 'true'
    });
    return res.json(alertas);
  } catch (error) {
    return handleFisioError(res, error, 'Error al obtener alertas clínicas.');
  }
});

// PATCH /api/fisio/alertas/:id/revisar (Acuse de recibo clínico auditado en RGPD)
router.patch('/alertas/:id/revisar', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const alerta = await FisioUseCases.marcarAlertaRevisada({
      fisioterapeutaId: req.usuario.id,
      resultadoId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({
      msg: 'Alerta clínica marcada como revisada.',
      alerta
    });
  } catch (error) {
    return handleFisioError(res, error, 'Error al revisar la alerta clínica.');
  }
});

// GET /api/fisio/horario
router.get('/horario', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const horario = await FisioRepository.obtenerHorario(req.usuario.id);
    return res.json(horario);
  } catch (error) {
    return handleFisioError(res, error, 'Error al obtener horario.');
  }
});

// POST /api/fisio/horario
router.post('/horario', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    if (!Array.isArray(req.body.dias)) {
      return res.status(400).json({ msg: 'Formato de días inválido.' });
    }
    await FisioRepository.reemplazarHorario(req.usuario.id, req.body.dias);
    return res.json({ msg: 'Horario actualizado correctamente.' });
  } catch (error) {
    return handleFisioError(res, error, 'Error al guardar horario.');
  }
});

// === BIBLIOTECA EN 2 NIVELES (OFICIAL LECTURA + PRIVADA CON DUPLICADO) ===

// GET /api/fisio/biblioteca
router.get('/biblioteca', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    const ejercicios = await FisioRepository.listarBibliotecaParaFisio(req.usuario.id);
    return res.json(ejercicios);
  } catch (error) {
    return handleFisioError(res, error, 'Error al obtener la biblioteca.');
  }
});

// POST /api/fisio/biblioteca (Crea en la biblioteca privada del fisioterapeuta)
router.post(
  '/biblioteca',
  [authMiddleware, fisioMiddleware, validate(ejercicioFisioSchema)],
  async (req, res) => {
    try {
      const nuevo = await FisioUseCases.crearEjercicioPropio({
        fisioterapeutaId: req.usuario.id,
        ...req.body,
        ip: req.ip
      });
      return res.status(201).json(nuevo);
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// POST /api/fisio/biblioteca/:id/duplicar (Copia ejercicio oficial a biblioteca privada del fisio)
router.post(
  '/biblioteca/:id/duplicar',
  [authMiddleware, fisioMiddleware, validate(duplicarEjercicioSchema)],
  async (req, res) => {
    try {
      const copia = await FisioUseCases.duplicarEjercicioAPrivado({
        fisioterapeutaId: req.usuario.id,
        ejercicioOrigenId: Number(req.params.id),
        nuevoNombre: req.body.nuevoNombre,
        ip: req.ip
      });
      return res.status(201).json({
        msg: 'Ejercicio duplicado en tu biblioteca personal. Ya puedes personalizarlo.',
        ejercicio: copia
      });
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// PUT /api/fisio/biblioteca/:id (Solo ejercicios propios del fisioterapeuta)
router.put(
  '/biblioteca/:id',
  [authMiddleware, fisioMiddleware, validate(ejercicioFisioSchema)],
  async (req, res) => {
    try {
      const actualizado = await FisioUseCases.actualizarEjercicioPropio({
        fisioterapeutaId: req.usuario.id,
        ejercicioId: Number(req.params.id),
        ...req.body,
        ip: req.ip
      });
      return res.json(actualizado);
    } catch (error) {
      return handleFisioError(res, error);
    }
  }
);

// DELETE /api/fisio/biblioteca/:id (Solo ejercicios propios del fisioterapeuta)
router.delete('/biblioteca/:id', [authMiddleware, fisioMiddleware], async (req, res) => {
  try {
    await FisioUseCases.eliminarEjercicioPropio({
      fisioterapeutaId: req.usuario.id,
      ejercicioId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({ msg: 'Ejercicio eliminado de tu biblioteca personal.' });
  } catch (error) {
    return handleFisioError(res, error);
  }
});

// === CATEGORÍAS (Lectura para fisios y pacientes; edición centralizada en Admin) ===
router.get('/categorias', [authMiddleware], async (req, res) => {
  try {
    const categorias = await Categoria.findAll({ order: [['nombre', 'ASC']] });
    return res.json(categorias);
  } catch (error) {
    return handleFisioError(res, error, 'Error al obtener categorías.');
  }
});

router.post('/categorias', [authMiddleware], (req, res) => {
  return res.status(403).json({
    msg: 'Las categorías globales de la clínica las gestiona el Administrador.'
  });
});

router.delete('/categorias/:id', [authMiddleware], (req, res) => {
  return res.status(403).json({
    msg: 'Las categorías globales de la clínica las gestiona el Administrador.'
  });
});

module.exports = router;
