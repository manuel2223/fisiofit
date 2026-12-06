const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const PacienteRutinaUseCases = require('../../2_application/use_cases/rutinas/PacienteRutinaUseCases');
const { feedbackResultadoSchema } = require('../validators/fisioSchemas');

function handleRutinaError(res, error, fallback = 'Error interno del servidor.') {
  if (error.name === 'AppError') {
    return res.status(error.statusCode).json({ msg: error.message });
  }
  console.error('Error en /api/rutinas:', error);
  return res.status(500).json({ msg: fallback });
}

// GET /api/rutinas (Rutinas asignadas al paciente autenticado)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const rutinas = await PacienteRutinaUseCases.obtenerMisRutinas(req.usuario.id);
    return res.json(rutinas);
  } catch (error) {
    return handleRutinaError(res, error);
  }
});

// GET /api/rutinas/ejercicio/:id (Comprueba propiedad antes de cargar reglas IA)
router.get('/ejercicio/:id', authMiddleware, async (req, res) => {
  try {
    const ejercicio = await PacienteRutinaUseCases.obtenerEjercicioParaEntrenar({
      pacienteId: req.usuario.id,
      ejercicioId: Number(req.params.id)
    });
    return res.json(ejercicio);
  } catch (error) {
    return handleRutinaError(res, error);
  }
});

// POST /api/rutinas/feedback (Cierra V-05: verifica que el ejercicio pertenece al paciente)
router.post('/feedback', [authMiddleware, validate(feedbackResultadoSchema)], async (req, res) => {
  try {
    const resultado = await PacienteRutinaUseCases.registrarFeedback({
      pacienteId: req.usuario.id,
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json({
      msg: 'Progreso guardado correctamente.',
      resultado
    });
  } catch (error) {
    return handleRutinaError(res, error, 'Error al guardar el progreso.');
  }
});

module.exports = router;
