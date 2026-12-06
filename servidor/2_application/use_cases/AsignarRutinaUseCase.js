const AppError = require('../errors/AppError');
const RutinaRepository = require('../../4_infrastructure/persistence/RutinaRepository');
const FisioRepository = require('../../4_infrastructure/persistence/FisioRepository');
const AuditService = require('../../4_infrastructure/services/AuditService');

class AsignarRutinaUseCase {
  static async execute(command) {
    const {
      pacienteId,
      fisioterapeutaId,
      nombreRutina,
      descripcion,
      frecuenciaSemanal,
      ejercicios,
      ip
    } = command;

    if (!pacienteId || !nombreRutina || !Array.isArray(ejercicios) || ejercicios.length === 0) {
      throw new AppError('Datos de entrada incompletos para la rutina.', 400);
    }

    const tieneAcceso = await FisioRepository.tieneVinculoActivo(fisioterapeutaId, pacienteId);
    if (!tieneAcceso) {
      throw new AppError(
        'Acceso denegado: este paciente no pertenece a tu cartera clínica asignada.',
        403
      );
    }

    const rutinaData = {
      nombre: nombreRutina.trim(),
      descripcion: descripcion || null,
      frecuenciaSemanal: frecuenciaSemanal || '3 sesiones / semana',
      pacienteAsignadoId: pacienteId,
      fisioterapeutaCreadorId: fisioterapeutaId,
      activa: true
    };

    const ejerciciosData = ejercicios.map((ej) => ({
      nombreEjercicio: ej.nombreEjercicio,
      descripcion: ej.descripcion || null,
      series: Number(ej.series) || 3,
      repeticiones: Number(ej.repeticiones) || 10,
      descansoSegundos: Number(ej.descansoSegundos) || 45,
      videoUrl: ej.videoUrl || null,
      reglasPostura: ej.reglasPostura || null,
      categoriaId: ej.categoriaId || null,
      ejercicioBibliotecaId: ej.ejercicioBibliotecaId || null
    }));

    const nuevaRutina = await RutinaRepository.crearRutinaConEjercicios(rutinaData, ejerciciosData);

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_ASSIGN_ROUTINE',
      entidad: 'Rutina',
      entidadId: nuevaRutina.id,
      detalles: { pacienteId, totalEjercicios: ejerciciosData.length },
      ip
    });

    return nuevaRutina;
  }
}

module.exports = AsignarRutinaUseCase;
