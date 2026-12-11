const AppError = require('../../errors/AppError');
const FisioRepository = require('../../../4_infrastructure/persistence/FisioRepository');
const RutinaRepository = require('../../../4_infrastructure/persistence/RutinaRepository');
const UsuarioRepository = require('../../../4_infrastructure/persistence/UsuarioRepository');
const AuditService = require('../../../4_infrastructure/services/AuditService');
const { EjercicioBiblioteca, Categoria, Rutina } = require('../../../3_domain/models');

class FisioUseCases {
  static async verificarCartera(fisioterapeutaId, pacienteId) {
    const permitido = await FisioRepository.tieneVinculoActivo(fisioterapeutaId, pacienteId);
    if (!permitido) {
      throw new AppError('Acceso denegado: este paciente no está asignado a tu cartera.', 403);
    }
  }

  static async vincularPacientePorEmail({ fisioterapeutaId, emailPaciente, ip }) {
    const paciente = await UsuarioRepository.findByEmail(emailPaciente);
    if (!paciente || paciente.rol !== 'paciente' || !paciente.activo) {
      throw new AppError('No existe ningún paciente activo con ese correo electrónico.', 404);
    }

    const vinculo = await FisioRepository.asegurarVinculo({
      pacienteId: paciente.id,
      fisioterapeutaId,
      origen: 'manual_fisio'
    });

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_LINK_PATIENT_BY_EMAIL',
      entidad: 'PacienteFisio',
      entidadId: vinculo.id,
      detalles: { pacienteId: paciente.id },
      ip
    });

    return {
      id: paciente.id,
      nombre: paciente.nombre,
      email: paciente.email
    };
  }

  static async obtenerFichaPaciente({ fisioterapeutaId, pacienteId, ip }) {
    await this.verificarCartera(fisioterapeutaId, pacienteId);

    const paciente = await FisioRepository.buscarPacienteActivoPorId(pacienteId);
    if (!paciente) {
      throw new AppError('Paciente no encontrado.', 404);
    }

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_VIEW_PATIENT_RECORD',
      entidad: 'Usuario',
      entidadId: paciente.id,
      ip
    });

    return paciente;
  }

  static async obtenerResultadosPaciente({ fisioterapeutaId, pacienteId }) {
    await this.verificarCartera(fisioterapeutaId, pacienteId);
    return FisioRepository.obtenerResultadosDePaciente(pacienteId);
  }

  static async obtenerRutinasPaciente({ fisioterapeutaId, pacienteId }) {
    await this.verificarCartera(fisioterapeutaId, pacienteId);
    return RutinaRepository.obtenerRutinasDePaciente(pacienteId);
  }

  static async listarMisAlertas({ fisioterapeutaId, incluirRevisadas = false }) {
    return FisioRepository.listarMisAlertasClinicas(fisioterapeutaId, { incluirRevisadas });
  }

  static async marcarAlertaRevisada({ fisioterapeutaId, resultadoId, ip }) {
    const resultado = await FisioRepository.obtenerResultadoPorId(resultadoId);
    if (!resultado) {
      throw new AppError('Alerta clínica no encontrada.', 404);
    }

    await this.verificarCartera(fisioterapeutaId, resultado.pacienteId);

    if (!resultado.alertaRevisada) {
      resultado.alertaRevisada = true;
      await resultado.save();

      await AuditService.registrar({
        actorId: fisioterapeutaId,
        actorRol: 'fisioterapeuta',
        accion: 'FISIO_REVIEW_PAIN_ALERT',
        entidad: 'Resultado',
        entidadId: resultado.id,
        detalles: {
          pacienteId: resultado.pacienteId,
          dolorEva: resultado.dolorEva
        },
        ip
      });
    }

    return resultado;
  }

  static async eliminarRutina({ fisioterapeutaId, rutinaId, ip }) {
    const rutina = await Rutina.findByPk(rutinaId);
    if (!rutina) {
      throw new AppError('Rutina no encontrada.', 404);
    }
    if (rutina.fisioterapeutaCreadorId !== fisioterapeutaId) {
      throw new AppError('No tienes permiso para eliminar una rutina creada por otro profesional.', 403);
    }

    await rutina.destroy();

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_DELETE_ROUTINE',
      entidad: 'Rutina',
      entidadId: Number(rutinaId),
      detalles: { pacienteId: rutina.pacienteAsignadoId },
      ip
    });
  }

  // === BIBLIOTECA EN 2 NIVELES ===

  static async crearEjercicioPropio({
    fisioterapeutaId,
    nombre,
    descripcion,
    videoUrl,
    categoriaId,
    reglasPostura,
    ip
  }) {
    const nuevo = await EjercicioBiblioteca.create({
      nombre: nombre.trim(),
      descripcion: descripcion || null,
      videoUrl: videoUrl === '' ? null : (videoUrl || null),
      categoriaId,
      fisioterapeutaId,
      reglasPostura: reglasPostura || null
    });

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_CREATE_PRIVATE_EXERCISE',
      entidad: 'EjercicioBiblioteca',
      entidadId: nuevo.id,
      detalles: { nombre: nuevo.nombre },
      ip
    });

    return nuevo;
  }

  static async actualizarEjercicioPropio({
    fisioterapeutaId,
    ejercicioId,
    nombre,
    descripcion,
    videoUrl,
    categoriaId,
    reglasPostura,
    ip
  }) {
    const ejercicio = await EjercicioBiblioteca.findByPk(ejercicioId);
    if (!ejercicio) {
      throw new AppError('Ejercicio no encontrado.', 404);
    }

    // Cierra V-02: Ningún fisio puede pisar ejercicios oficiales (null) ni de otro fisio
    if (ejercicio.fisioterapeutaId !== fisioterapeutaId) {
      throw new AppError(
        'Este ejercicio pertenece al Catálogo Oficial o a otro profesional. Usa "Duplicar y personalizar" para crear tu propia versión.',
        403
      );
    }

    ejercicio.nombre = nombre.trim();
    ejercicio.descripcion = descripcion ?? ejercicio.descripcion;
    ejercicio.videoUrl = videoUrl === '' ? null : (videoUrl ?? ejercicio.videoUrl);
    ejercicio.categoriaId = categoriaId ?? ejercicio.categoriaId;
    if (reglasPostura !== undefined) {
      ejercicio.reglasPostura = reglasPostura;
    }

    await ejercicio.save();

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_UPDATE_PRIVATE_EXERCISE',
      entidad: 'EjercicioBiblioteca',
      entidadId: ejercicio.id,
      ip
    });

    return ejercicio;
  }

  static async eliminarEjercicioPropio({ fisioterapeutaId, ejercicioId, ip }) {
    const ejercicio = await EjercicioBiblioteca.findByPk(ejercicioId);
    if (!ejercicio) {
      throw new AppError('Ejercicio no encontrado.', 404);
    }

    if (ejercicio.fisioterapeutaId !== fisioterapeutaId) {
      throw new AppError(
        'No puedes eliminar ejercicios del Catálogo Oficial ni de otros profesionales.',
        403
      );
    }

    try {
      await ejercicio.destroy();
      await AuditService.registrar({
        actorId: fisioterapeutaId,
        actorRol: 'fisioterapeuta',
        accion: 'FISIO_DELETE_PRIVATE_EXERCISE',
        entidad: 'EjercicioBiblioteca',
        entidadId: Number(ejercicioId),
        ip
      });
    } catch (error) {
      if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw new AppError('No se puede borrar: este ejercicio está siendo usado en una rutina.', 400);
      }
      throw error;
    }
  }

  static async duplicarEjercicioAPrivado({ fisioterapeutaId, ejercicioOrigenId, nuevoNombre, ip }) {
    const origen = await EjercicioBiblioteca.findByPk(ejercicioOrigenId);
    if (!origen) {
      throw new AppError('Ejercicio de origen no encontrado.', 404);
    }

    // Solo puede duplicar uno oficial (null) o uno suyo propio
    if (origen.fisioterapeutaId !== null && origen.fisioterapeutaId !== fisioterapeutaId) {
      throw new AppError('Acceso denegado al ejercicio solicitado.', 403);
    }

    const nombreFinal = nuevoNombre?.trim() || `${origen.nombre} (Mi versión)`;

    const copia = await EjercicioBiblioteca.create({
      nombre: nombreFinal,
      descripcion: origen.descripcion,
      videoUrl: origen.videoUrl,
      categoriaId: origen.categoriaId,
      fisioterapeutaId,
      origenBibliotecaId: origen.id,
      reglasPostura: origen.reglasPostura
    });

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_DUPLICATE_EXERCISE',
      entidad: 'EjercicioBiblioteca',
      entidadId: copia.id,
      detalles: { origenId: origen.id, nombreFinal },
      ip
    });

    const copiaConCategoria = await EjercicioBiblioteca.findByPk(copia.id, {
      include: [{ model: Categoria, as: 'categoria', attributes: ['id', 'nombre'] }]
    });

    return {
      ...copiaConCategoria.toJSON(),
      esOficial: false,
      editablePorMi: true
    };
  }
}

module.exports = FisioUseCases;
