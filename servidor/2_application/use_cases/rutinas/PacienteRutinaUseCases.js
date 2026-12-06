const AppError = require('../../errors/AppError');
const RutinaRepository = require('../../../4_infrastructure/persistence/RutinaRepository');
const AuditService = require('../../../4_infrastructure/services/AuditService');

class PacienteRutinaUseCases {
  static async obtenerMisRutinas(pacienteId) {
    return RutinaRepository.obtenerRutinasDePaciente(pacienteId);
  }

  static async obtenerEjercicioParaEntrenar({ pacienteId, ejercicioId }) {
    const ejercicio = await RutinaRepository.obtenerEjercicioConRutina(ejercicioId);
    if (!ejercicio || !ejercicio.rutina) {
      throw new AppError('Ejercicio no encontrado.', 404);
    }

    if (ejercicio.rutina.pacienteAsignadoId !== pacienteId) {
      throw new AppError('Acceso denegado: este ejercicio no pertenece a tus rutinas.', 403);
    }

    return ejercicio;
  }

  /**
   * Guarda el resultado de entrenamiento del paciente verificando propiedad (cierra V-05)
   * y admitiendo tanto escala EVA (0-10) + telemetría IA como el booleano clásico `dolor`.
   */
  static async registrarFeedback({
    pacienteId,
    ejercicioId,
    dificultad,
    dolor,
    dolorEva,
    modoFuente,
    seriesCompletadas,
    repeticionesValidas,
    repeticionesIncorrectas,
    anguloMinAlcanzado,
    anguloMaxAlcanzado,
    precisionPosturalPct,
    duracionSegundos,
    comentarios,
    ip
  }) {
    const ejercicio = await RutinaRepository.obtenerEjercicioConRutina(ejercicioId);
    if (!ejercicio || !ejercicio.rutina) {
      throw new AppError('Ejercicio no encontrado.', 404);
    }

    if (ejercicio.rutina.pacienteAsignadoId !== pacienteId) {
      throw new AppError('Acceso denegado: no puedes registrar progreso sobre rutinas ajenas.', 403);
    }

    const evaNormalizado =
      dolorEva !== undefined && dolorEva !== null
        ? Math.max(0, Math.min(10, Number(dolorEva)))
        : dolor
          ? 6
          : 0;

    const hayDolorRelevante = dolor !== undefined ? Boolean(dolor) || evaNormalizado >= 4 : evaNormalizado >= 4;

    const nuevoResultado = await RutinaRepository.crearResultado({
      ejercicioId: ejercicio.id,
      pacienteId,
      dificultad,
      dolor: hayDolorRelevante,
      dolorEva: evaNormalizado,
      modoFuente: modoFuente || 'webcam',
      seriesCompletadas: Number(seriesCompletadas) || 0,
      repeticionesValidas: Number(repeticionesValidas) || 0,
      repeticionesIncorrectas: Number(repeticionesIncorrectas) || 0,
      anguloMinAlcanzado: anguloMinAlcanzado ?? null,
      anguloMaxAlcanzado: anguloMaxAlcanzado ?? null,
      precisionPosturalPct: precisionPosturalPct ?? null,
      duracionSegundos: Number(duracionSegundos) || 0,
      alertaRevisada: false,
      comentarios: comentarios || null
    });

    await AuditService.registrar({
      actorId: pacienteId,
      actorRol: 'paciente',
      accion: evaNormalizado >= 7 ? 'ALERT_HIGH_PAIN_EVA' : 'PATIENT_SUBMIT_RESULT',
      entidad: 'Resultado',
      entidadId: nuevoResultado.id,
      detalles: {
        ejercicioId: ejercicio.id,
        dolorEva: evaNormalizado,
        repeticionesValidas: nuevoResultado.repeticionesValidas
      },
      ip
    });

    return nuevoResultado;
  }
}

module.exports = PacienteRutinaUseCases;
