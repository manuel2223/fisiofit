const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const AgendaUseCases = require('../../2_application/use_cases/citas/AgendaUseCases');
const AgendaRepository = require('../../4_infrastructure/persistence/AgendaRepository');
const { reservarCitaSchema } = require('../validators/agendaSchemas');

function handleCitaError(res, error, fallback = 'Error interno al gestionar la cita.') {
  if (error.name === 'AppError') {
    return res.status(error.statusCode).json({ msg: error.message });
  }
  console.error('Error en /api/citas:', error);
  return res.status(500).json({ msg: fallback });
}

// GET /api/citas/resumen-agenda/:fisioId (Días laborables reales y próximos bloqueos del profesional)
router.get('/resumen-agenda/:fisioId', authMiddleware, async (req, res) => {
  try {
    const resumen = await AgendaUseCases.obtenerResumenAgendaFisio(Number(req.params.fisioId));
    return res.json(resumen);
  } catch (error) {
    return handleCitaError(res, error);
  }
});

// GET /api/citas/disponibilidad/:fecha?fisioId=...
router.get('/disponibilidad/:fecha', authMiddleware, async (req, res) => {
  try {
    const { fecha } = req.params;
    const fisioId = Number(req.query.fisioId);

    if (!fisioId || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return res.status(400).json({ msg: 'Parámetros de fecha o fisioterapeuta no válidos.' });
    }

    const disponibilidad = await AgendaUseCases.calcularDisponibilidad({
      fisioId,
      fechaStr: fecha
    });
    return res.json(disponibilidad);
  } catch (error) {
    return handleCitaError(res, error, 'Error al calcular disponibilidad.');
  }
});

// POST /api/citas/reservar (Transaccional: anti-solapamiento, validación de turno, vacaciones y fechas pasadas)
router.post('/reservar', [authMiddleware, validate(reservarCitaSchema)], async (req, res) => {
  try {
    const nuevaCita = await AgendaUseCases.reservarCita({
      usuarioAutenticado: req.usuario,
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json({
      msg: 'Cita reservada exitosamente.',
      cita: nuevaCita
    });
  } catch (error) {
    return handleCitaError(res, error, 'Error al reservar la cita.');
  }
});

// GET /api/citas/mis-citas (Historial completo del paciente)
router.get('/mis-citas', authMiddleware, async (req, res) => {
  try {
    const citas = await AgendaRepository.findMisCitasPaciente(req.usuario.id);
    return res.json(citas);
  } catch (error) {
    return handleCitaError(res, error);
  }
});

// DELETE /api/citas/:id (Cancelación lógica: cambia estado a 'cancelada' sin borrar la fila histórica)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const citaCancelada = await AgendaUseCases.cancelarCitaPorPaciente({
      pacienteId: req.usuario.id,
      citaId: Number(req.params.id),
      motivoCancelacion: req.body?.motivo,
      ip: req.ip
    });
    return res.json({
      msg: 'Cita cancelada correctamente.',
      cita: citaCancelada
    });
  } catch (error) {
    return handleCitaError(res, error, 'Error al cancelar la reserva.');
  }
});

module.exports = router;
