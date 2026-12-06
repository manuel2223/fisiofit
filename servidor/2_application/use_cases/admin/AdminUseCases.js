const AppError = require('../../errors/AppError');
const UsuarioRepository = require('../../../4_infrastructure/persistence/UsuarioRepository');
const AdminRepository = require('../../../4_infrastructure/persistence/AdminRepository');
const AuditService = require('../../../4_infrastructure/services/AuditService');
const { EjercicioBiblioteca, Categoria } = require('../../../3_domain/models');

class AdminUseCases {
  static async obtenerDashboardGlobal() {
    const [kpis, fisioterapeutas, pacientes] = await Promise.all([
      AdminRepository.obtenerKpisGlobales(),
      AdminRepository.findAllFisios(),
      AdminRepository.findAllPacientesConCartera()
    ]);

    return { kpis, fisioterapeutas, pacientes };
  }

  static async crearFisioterapeuta({
    adminId,
    nombre,
    email,
    password,
    numColegiado,
    especialidad,
    ip
  }) {
    const existente = await UsuarioRepository.findByEmail(email);
    if (existente) {
      throw new AppError('Ya existe una cuenta registrada con ese correo electrónico.', 400);
    }

    const nuevoFisio = await UsuarioRepository.create({
      nombre: nombre.trim(),
      email,
      password,
      rol: 'fisioterapeuta',
      numColegiado: numColegiado?.trim() || null,
      especialidad: especialidad?.trim() || 'Fisioterapia General',
      activo: true
    });

    await AdminRepository.crearHorarioInicialPorDefecto(nuevoFisio.id);

    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_CREATE_FISIO',
      entidad: 'Usuario',
      entidadId: nuevoFisio.id,
      detalles: { email: nuevoFisio.email, numColegiado: nuevoFisio.numColegiado },
      ip
    });

    return {
      id: nuevoFisio.id,
      nombre: nuevoFisio.nombre,
      email: nuevoFisio.email,
      rol: nuevoFisio.rol,
      numColegiado: nuevoFisio.numColegiado,
      especialidad: nuevoFisio.especialidad,
      activo: nuevoFisio.activo
    };
  }

  static async actualizarUsuario({
    adminId,
    targetUserId,
    nombre,
    numColegiado,
    especialidad,
    activo,
    ip
  }) {
    const usuario = await UsuarioRepository.findById(targetUserId);
    if (!usuario) {
      throw new AppError('Usuario no encontrado.', 404);
    }

    if (usuario.id === adminId && activo === false) {
      throw new AppError('No puedes desactivar tu propia cuenta de administrador.', 400);
    }

    if (nombre !== undefined) usuario.nombre = nombre.trim();
    if (numColegiado !== undefined) usuario.numColegiado = numColegiado ? numColegiado.trim() : null;
    if (especialidad !== undefined) usuario.especialidad = especialidad ? especialidad.trim() : null;

    const seDesactiva = activo === false && usuario.activo === true;
    if (activo !== undefined) {
      usuario.activo = activo;
    }

    await usuario.save();

    if (seDesactiva) {
      await UsuarioRepository.revokeAllUserRefreshTokens(usuario.id);
    }

    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: seDesactiva ? 'ADMIN_DEACTIVATE_USER' : 'ADMIN_UPDATE_USER',
      entidad: 'Usuario',
      entidadId: usuario.id,
      detalles: { rolObjetivo: usuario.rol, activo: usuario.activo },
      ip
    });

    return {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      numColegiado: usuario.numColegiado,
      especialidad: usuario.especialidad,
      activo: usuario.activo
    };
  }

  static async asignarPacienteAFisio({
    adminId,
    pacienteId,
    fisioterapeutaId,
    reemplazarAnteriores = false,
    ip
  }) {
    const [paciente, fisio] = await Promise.all([
      UsuarioRepository.findById(pacienteId),
      UsuarioRepository.findById(fisioterapeutaId)
    ]);

    if (!paciente || paciente.rol !== 'paciente') {
      throw new AppError('El usuario seleccionado como paciente no es válido.', 404);
    }
    if (!fisio || fisio.rol !== 'fisioterapeuta' || !fisio.activo) {
      throw new AppError('El fisioterapeuta seleccionado no existe o está inactivo.', 400);
    }

    const vinculo = await AdminRepository.upsertVinculoPacienteFisio({
      pacienteId,
      fisioterapeutaId,
      origen: 'manual_admin',
      reemplazarAnteriores
    });

    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_ASSIGN_PACIENTE_FISIO',
      entidad: 'PacienteFisio',
      entidadId: vinculo.id,
      detalles: { pacienteId, fisioterapeutaId, reemplazarAnteriores },
      ip
    });

    return vinculo;
  }

  static async desvincularPacienteDeFisio({ adminId, pacienteId, fisioterapeutaId, ip }) {
    await AdminRepository.desactivarVinculoPacienteFisio({ pacienteId, fisioterapeutaId });

    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_UNASSIGN_PACIENTE_FISIO',
      entidad: 'PacienteFisio',
      detalles: { pacienteId, fisioterapeutaId },
      ip
    });
  }

  static async crearEjercicioOficial({
    adminId,
    nombre,
    descripcion,
    videoUrl,
    categoriaId,
    reglasPostura,
    ip
  }) {
    const ejercicio = await EjercicioBiblioteca.create({
      nombre: nombre.trim(),
      descripcion: descripcion || null,
      videoUrl: videoUrl || null,
      categoriaId,
      fisioterapeutaId: null, // null = Catálogo Oficial de Clínica
      reglasPostura: reglasPostura || null
    });

    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_CREATE_OFFICIAL_EXERCISE',
      entidad: 'EjercicioBiblioteca',
      entidadId: ejercicio.id,
      detalles: { nombre: ejercicio.nombre },
      ip
    });

    return ejercicio;
  }

  static async actualizarEjercicioOficial({
    adminId,
    ejercicioId,
    nombre,
    descripcion,
    videoUrl,
    categoriaId,
    reglasPostura,
    ip
  }) {
    const ejercicio = await EjercicioBiblioteca.findOne({
      where: { id: ejercicioId, fisioterapeutaId: null }
    });
    if (!ejercicio) {
      throw new AppError('Ejercicio oficial no encontrado.', 404);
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
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_UPDATE_OFFICIAL_EXERCISE',
      entidad: 'EjercicioBiblioteca',
      entidadId: ejercicio.id,
      detalles: { nombre: ejercicio.nombre },
      ip
    });

    return ejercicio;
  }

  static async eliminarEjercicioOficial({ adminId, ejercicioId, ip }) {
    const ejercicio = await EjercicioBiblioteca.findOne({
      where: { id: ejercicioId, fisioterapeutaId: null }
    });
    if (!ejercicio) {
      throw new AppError('Ejercicio oficial no encontrado.', 404);
    }

    try {
      const nombreBorrado = ejercicio.nombre;
      await ejercicio.destroy();
      await AuditService.registrar({
        actorId: adminId,
        actorRol: 'admin',
        accion: 'ADMIN_DELETE_OFFICIAL_EXERCISE',
        entidad: 'EjercicioBiblioteca',
        entidadId: Number(ejercicioId),
        detalles: { nombre: nombreBorrado },
        ip
      });
    } catch (error) {
      if (error.name === 'SequelizeForeignKeyConstraintError') {
        throw new AppError('No se puede eliminar porque está en uso en alguna rutina.', 400);
      }
      throw error;
    }
  }

  static async crearCategoria({ adminId, nombre, ip }) {
    const limpia = nombre.trim();
    const existente = await Categoria.findOne({ where: { nombre: limpia } });
    if (existente) {
      throw new AppError('Esa categoría ya existe en el catálogo.', 400);
    }
    const nueva = await Categoria.create({ nombre: limpia });
    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_CREATE_CATEGORY',
      entidad: 'Categoria',
      entidadId: nueva.id,
      detalles: { nombre: nueva.nombre },
      ip
    });
    return nueva;
  }

  static async eliminarCategoria({ adminId, categoriaId, ip }) {
    const cat = await Categoria.findByPk(categoriaId);
    if (!cat) {
      throw new AppError('Categoría no encontrada.', 404);
    }
    const enUso = await EjercicioBiblioteca.count({ where: { categoriaId } });
    if (enUso > 0) {
      throw new AppError(
        `No se puede eliminar la categoría porque tiene ${enUso} ejercicios asociados.`,
        400
      );
    }
    await cat.destroy();
    await AuditService.registrar({
      actorId: adminId,
      actorRol: 'admin',
      accion: 'ADMIN_DELETE_CATEGORY',
      entidad: 'Categoria',
      entidadId: Number(categoriaId),
      ip
    });
  }

  static async consultarAuditLogs({ actorId, limit, offset, accion, actorRol, ip }) {
    const resultado = await AdminRepository.listarAuditLogs({
      limit: Math.min(Number(limit) || 50, 200),
      offset: Number(offset) || 0,
      accion: accion || null,
      actorRol: actorRol || null
    });

    await AuditService.registrar({
      actorId,
      actorRol: 'admin',
      accion: 'ADMIN_VIEW_AUDIT_LOGS',
      entidad: 'AuditLog',
      ip
    });

    return resultado;
  }
}

module.exports = AdminUseCases;
