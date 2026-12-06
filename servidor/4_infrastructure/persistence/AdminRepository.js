const { Op } = require('sequelize');
const {
  Usuario,
  Cita,
  PacienteFisio,
  Disponibilidad,
  EjercicioBiblioteca,
  Categoria,
  Resultado,
  AuditLog
} = require('../../3_domain/models');

class AdminRepository {
  static async findAllFisios() {
    const fisios = await Usuario.findAll({
      where: { rol: 'fisioterapeuta' },
      attributes: ['id', 'nombre', 'email', 'numColegiado', 'especialidad', 'activo', 'createdAt'],
      include: [
        {
          model: PacienteFisio,
          as: 'carteraPacientes',
          where: { activo: true },
          required: false,
          attributes: ['id', 'pacienteId']
        }
      ],
      order: [['nombre', 'ASC']]
    });

    return fisios.map((f) => {
      const json = f.toJSON();
      return {
        id: json.id,
        nombre: json.nombre,
        email: json.email,
        numColegiado: json.numColegiado,
        especialidad: json.especialidad,
        activo: json.activo,
        createdAt: json.createdAt,
        totalPacientesAsignados: json.carteraPacientes ? json.carteraPacientes.length : 0
      };
    });
  }

  static async findAllPacientesConCartera() {
    const pacientes = await Usuario.findAll({
      where: { rol: 'paciente' },
      attributes: ['id', 'nombre', 'email', 'activo', 'consentimientoRgpdAt', 'createdAt'],
      include: [
        {
          model: PacienteFisio,
          as: 'vinculosFisio',
          where: { activo: true },
          required: false,
          include: [
            {
              model: Usuario,
              as: 'fisioterapeuta',
              attributes: ['id', 'nombre', 'email', 'especialidad']
            }
          ]
        }
      ],
      order: [['nombre', 'ASC']]
    });

    return pacientes.map((p) => {
      const json = p.toJSON();
      return {
        id: json.id,
        nombre: json.nombre,
        email: json.email,
        activo: json.activo,
        consentimientoRgpdAt: json.consentimientoRgpdAt,
        createdAt: json.createdAt,
        fisioterapeutas: (json.vinculosFisio || [])
          .filter((v) => v.fisioterapeuta)
          .map((v) => ({
            vinculoId: v.id,
            origen: v.origen,
            ...v.fisioterapeuta
          }))
      };
    });
  }

  static async crearHorarioInicialPorDefecto(fisioterapeutaId) {
    const dias = [1, 2, 3, 4, 5].map((diaSemana) => ({
      diaSemana,
      horaInicio: '09:00',
      horaFin: '20:00',
      tieneDescanso: true,
      horaInicioDescanso: '14:00',
      horaFinDescanso: '16:00',
      activo: true,
      fisioterapeutaId
    }));
    dias.push(
      {
        diaSemana: 0,
        horaInicio: '09:00',
        horaFin: '14:00',
        tieneDescanso: false,
        horaInicioDescanso: null,
        horaFinDescanso: null,
        activo: false,
        fisioterapeutaId
      },
      {
        diaSemana: 6,
        horaInicio: '09:00',
        horaFin: '14:00',
        tieneDescanso: false,
        horaInicioDescanso: null,
        horaFinDescanso: null,
        activo: false,
        fisioterapeutaId
      }
    );
    await Disponibilidad.bulkCreate(dias);
  }

  static async upsertVinculoPacienteFisio({ pacienteId, fisioterapeutaId, origen, reemplazarAnteriores }) {
    if (reemplazarAnteriores) {
      await PacienteFisio.update(
        { activo: false },
        { where: { pacienteId, fisioterapeutaId: { [Op.ne]: fisioterapeutaId } } }
      );
    }

    const existente = await PacienteFisio.findOne({
      where: { pacienteId, fisioterapeutaId }
    });

    if (existente) {
      existente.activo = true;
      existente.origen = origen;
      await existente.save();
      return existente;
    }

    return PacienteFisio.create({
      pacienteId,
      fisioterapeutaId,
      origen,
      activo: true
    });
  }

  static async desactivarVinculoPacienteFisio({ pacienteId, fisioterapeutaId }) {
    return PacienteFisio.update(
      { activo: false },
      { where: { pacienteId, fisioterapeutaId } }
    );
  }

  static async obtenerKpisGlobales() {
    const ahora = new Date();
    const inicioHoy = new Date(ahora);
    inicioHoy.setHours(0, 0, 0, 0);
    const finHoy = new Date(ahora);
    finHoy.setHours(23, 59, 59, 999);

    const [
      fisiosActivos,
      pacientesActivos,
      citasHoy,
      citasCompletadasTotal,
      citasCanceladasTotal,
      alertasDolorPendientes,
      ejerciciosOficiales
    ] = await Promise.all([
      Usuario.count({ where: { rol: 'fisioterapeuta', activo: true } }),
      Usuario.count({ where: { rol: 'paciente', activo: true } }),
      Cita.count({
        where: {
          fechaHoraInicio: { [Op.between]: [inicioHoy, finHoy] },
          estado: { [Op.in]: ['pendiente', 'confirmada', 'completada'] }
        }
      }),
      Cita.count({ where: { estado: 'completada' } }),
      Cita.count({ where: { estado: 'cancelada' } }),
      Resultado.count({ where: { dolorEva: { [Op.gte]: 7 }, alertaRevisada: false } }),
      EjercicioBiblioteca.count({ where: { fisioterapeutaId: null } })
    ]);

    return {
      fisiosActivos,
      pacientesActivos,
      citasHoy,
      citasCompletadasTotal,
      citasCanceladasTotal,
      alertasDolorPendientes,
      ejerciciosOficiales
    };
  }

  static async listarCatalogoOficial() {
    return EjercicioBiblioteca.findAll({
      where: { fisioterapeutaId: null },
      include: [{ model: Categoria, as: 'categoria', attributes: ['id', 'nombre'] }],
      order: [['nombre', 'ASC']]
    });
  }

  static async listarAuditLogs({ limit = 50, offset = 0, accion = null, actorRol = null }) {
    const where = {};
    if (accion) {
      where.accion = { [Op.like]: `%${accion}%` };
    }
    if (actorRol) {
      where.actorRol = actorRol;
    }

    const { count, rows } = await AuditLog.findAndCountAll({
      where,
      include: [
        {
          model: Usuario,
          as: 'actor',
          attributes: ['id', 'nombre', 'email', 'rol']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    return { total: count, logs: rows };
  }
}

module.exports = AdminRepository;
