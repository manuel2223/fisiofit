const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const validate = require('../middleware/validateMiddleware');
const AdminUseCases = require('../../2_application/use_cases/admin/AdminUseCases');
const AgendaUseCases = require('../../2_application/use_cases/citas/AgendaUseCases');
const AdminRepository = require('../../4_infrastructure/persistence/AdminRepository');
const AgendaRepository = require('../../4_infrastructure/persistence/AgendaRepository');
const {
  crearFisioSchema,
  actualizarUsuarioSchema,
  asignarPacienteFisioSchema,
  ejercicioOficialSchema,
  categoriaSchema
} = require('../validators/adminSchemas');
const { bloqueoAgendaSchema } = require('../validators/agendaSchemas');

router.use(authMiddleware, adminMiddleware);

function handleAdminError(res, error, fallback = 'Error interno en administración.') {
  if (error.name === 'AppError') {
    return res.status(error.statusCode).json({ msg: error.message });
  }
  console.error('Error en /api/admin:', error);
  return res.status(500).json({ msg: fallback });
}

// GET /api/admin/dashboard (KPIs globales + fisioterapeutas + pacientes con cartera)
router.get('/dashboard', async (req, res) => {
  try {
    const data = await AdminUseCases.obtenerDashboardGlobal();
    return res.json(data);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// POST /api/admin/fisioterapeutas (Alta de nuevo fisioterapeuta con nº de colegiado)
router.post('/fisioterapeutas', validate(crearFisioSchema), async (req, res) => {
  try {
    const nuevoFisio = await AdminUseCases.crearFisioterapeuta({
      adminId: req.usuario.id,
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json({
      msg: 'Fisioterapeuta dado de alta correctamente.',
      fisioterapeuta: nuevoFisio
    });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// PATCH /api/admin/usuarios/:id (Activar/desactivar fisios o pacientes y editar datos colegiados)
router.patch('/usuarios/:id', validate(actualizarUsuarioSchema), async (req, res) => {
  try {
    const actualizado = await AdminUseCases.actualizarUsuario({
      adminId: req.usuario.id,
      targetUserId: Number(req.params.id),
      ...req.body,
      ip: req.ip
    });
    return res.json({
      msg: 'Usuario actualizado correctamente.',
      usuario: actualizado
    });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// POST /api/admin/asignaciones (Vincular o reasignar paciente a fisioterapeuta)
router.post('/asignaciones', validate(asignarPacienteFisioSchema), async (req, res) => {
  try {
    const vinculo = await AdminUseCases.asignarPacienteAFisio({
      adminId: req.usuario.id,
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json({
      msg: 'Paciente asignado al fisioterapeuta correctamente.',
      vinculo
    });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// DELETE /api/admin/asignaciones/:pacienteId/:fisioterapeutaId
router.delete('/asignaciones/:pacienteId/:fisioterapeutaId', async (req, res) => {
  try {
    await AdminUseCases.desvincularPacienteDeFisio({
      adminId: req.usuario.id,
      pacienteId: Number(req.params.pacienteId),
      fisioterapeutaId: Number(req.params.fisioterapeutaId),
      ip: req.ip
    });
    return res.json({ msg: 'Vínculo desactivado correctamente.' });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// GET /api/admin/catalogo (Catálogo Oficial de ejercicios de la clínica)
router.get('/catalogo', async (req, res) => {
  try {
    const ejercicios = await AdminRepository.listarCatalogoOficial();
    return res.json(ejercicios);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// POST /api/admin/catalogo
router.post('/catalogo', validate(ejercicioOficialSchema), async (req, res) => {
  try {
    const ejercicio = await AdminUseCases.crearEjercicioOficial({
      adminId: req.usuario.id,
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json(ejercicio);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// PUT /api/admin/catalogo/:id
router.put('/catalogo/:id', validate(ejercicioOficialSchema), async (req, res) => {
  try {
    const ejercicio = await AdminUseCases.actualizarEjercicioOficial({
      adminId: req.usuario.id,
      ejercicioId: Number(req.params.id),
      ...req.body,
      ip: req.ip
    });
    return res.json(ejercicio);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// DELETE /api/admin/catalogo/:id
router.delete('/catalogo/:id', async (req, res) => {
  try {
    await AdminUseCases.eliminarEjercicioOficial({
      adminId: req.usuario.id,
      ejercicioId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({ msg: 'Ejercicio oficial eliminado.' });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// POST /api/admin/categorias
router.post('/categorias', validate(categoriaSchema), async (req, res) => {
  try {
    const cat = await AdminUseCases.crearCategoria({
      adminId: req.usuario.id,
      nombre: req.body.nombre,
      ip: req.ip
    });
    return res.status(201).json(cat);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// DELETE /api/admin/categorias/:id
router.delete('/categorias/:id', async (req, res) => {
  try {
    await AdminUseCases.eliminarCategoria({
      adminId: req.usuario.id,
      categoriaId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({ msg: 'Categoría eliminada.' });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// GET /api/admin/bloqueos (Festivos globales de toda la clínica)
router.get('/bloqueos', async (req, res) => {
  try {
    const bloqueos = await AgendaRepository.listarBloqueosGlobales();
    return res.json(bloqueos);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// POST /api/admin/bloqueos
router.post('/bloqueos', validate(bloqueoAgendaSchema), async (req, res) => {
  try {
    const bloqueo = await AgendaUseCases.crearBloqueoAgenda({
      actorId: req.usuario.id,
      actorRol: 'admin',
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json({ msg: 'Festivo global de clínica registrado.', bloqueo });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// DELETE /api/admin/bloqueos/:id
router.delete('/bloqueos/:id', async (req, res) => {
  try {
    await AgendaUseCases.eliminarBloqueoAgenda({
      actorId: req.usuario.id,
      actorRol: 'admin',
      bloqueoId: Number(req.params.id),
      ip: req.ip
    });
    return res.json({ msg: 'Festivo global eliminado.' });
  } catch (error) {
    return handleAdminError(res, error);
  }
});

// GET /api/admin/audit-logs (Visor de auditoría RGPD)
router.get('/audit-logs', async (req, res) => {
  try {
    const resultado = await AdminUseCases.consultarAuditLogs({
      actorId: req.usuario.id,
      limit: req.query.limit,
      offset: req.query.offset,
      accion: req.query.accion,
      actorRol: req.query.actorRol,
      ip: req.ip
    });
    return res.json(resultado);
  } catch (error) {
    return handleAdminError(res, error);
  }
});

module.exports = router;
