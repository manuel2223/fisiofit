const { Op } = require('sequelize');
const {
  Cita,
  Usuario,
  Disponibilidad,
  BloqueoAgenda,
  NotaClinica
} = require('../../3_domain/models');

class AgendaRepository {
  static async findDisponibilidadDia(fisioterapeutaId, diaSemana) {
    return Disponibilidad.findOne({
      where: { fisioterapeutaId, diaSemana }
    });
  }

  static async findDiasActivosFisio(fisioterapeutaId) {
    const filas = await Disponibilidad.findAll({
      where: { fisioterapeutaId, activo: true },
      attributes: ['diaSemana'],
      order: [['diaSemana', 'ASC']]
    });
    return filas.map((f) => f.diaSemana);
  }

  static async findBloqueosEnRango(fisioterapeutaId, inicioUtc, finUtc) {
    return BloqueoAgenda.findAll({
      where: {
        [Op.or]: [{ fisioterapeutaId }, { fisioterapeutaId: null }],
        fechaInicio: { [Op.lt]: finUtc },
        fechaFin: { [Op.gt]: inicioUtc }
      },
      order: [['fechaInicio', 'ASC']]
    });
  }

  static async listarBloqueosDeFisio(fisioterapeutaId) {
    const bloqueos = await BloqueoAgenda.findAll({
      where: {
        [Op.or]: [{ fisioterapeutaId }, { fisioterapeutaId: null }]
      },
      order: [['fechaInicio', 'ASC']]
    });

    return bloqueos.map((b) => ({
      ...b.toJSON(),
      esGlobalClinica: b.fisioterapeutaId === null
    }));
  }

  static async listarBloqueosGlobales() {
    return BloqueoAgenda.findAll({
      where: { fisioterapeutaId: null },
      order: [['fechaInicio', 'ASC']]
    });
  }

  static async crearBloqueo(datos) {
    return BloqueoAgenda.create(datos);
  }

  static async findBloqueoById(id) {
    return BloqueoAgenda.findByPk(id);
  }

  static async findCitasActivasEnRango(fisioterapeutaId, inicioUtc, finUtc, transaction = null) {
    const options = {
      where: {
        fisioterapeutaId,
        estado: { [Op.not]: 'cancelada' },
        fechaHoraInicio: { [Op.lt]: finUtc },
        fechaHoraFin: { [Op.gt]: inicioUtc }
      },
      order: [['fechaHoraInicio', 'ASC']]
    };

    if (transaction) {
      options.transaction = transaction;
      options.lock = transaction.LOCK.UPDATE;
    }

    return Cita.findAll(options);
  }

  static async findCitaSolapadaPaciente(pacienteId, inicioUtc, finUtc, transaction = null) {
    const options = {
      where: {
        pacienteId,
        estado: { [Op.not]: 'cancelada' },
        fechaHoraInicio: { [Op.lt]: finUtc },
        fechaHoraFin: { [Op.gt]: inicioUtc }
      }
    };
    if (transaction) {
      options.transaction = transaction;
      options.lock = transaction.LOCK.UPDATE;
    }
    return Cita.findOne(options);
  }

  static async findMisCitasPaciente(pacienteId) {
    return Cita.findAll({
      where: { pacienteId },
      include: [
        {
          model: Usuario,
          as: 'fisioterapeuta',
          attributes: ['id', 'nombre', 'especialidad']
        }
      ],
      order: [['fechaHoraInicio', 'DESC']]
    });
  }

  static async findCitaCompletaById(citaId) {
    return Cita.findByPk(citaId, {
      include: [
        { model: Usuario, as: 'paciente', attributes: ['id', 'nombre', 'email'] },
        { model: Usuario, as: 'fisioterapeuta', attributes: ['id', 'nombre', 'email'] },
        { model: NotaClinica, as: 'notaClinica', required: false }
      ]
    });
  }

  static async upsertNotaSoap({
    citaId,
    pacienteId,
    fisioterapeutaId,
    subjetivo,
    objetivo,
    analisis,
    plan
  }) {
    const existente = await NotaClinica.findOne({ where: { citaId } });
    if (existente) {
      existente.subjetivo = subjetivo ?? existente.subjetivo;
      existente.objetivo = objetivo ?? existente.objetivo;
      existente.analisis = analisis ?? existente.analisis;
      existente.plan = plan ?? existente.plan;
      await existente.save();
      return existente;
    }

    return NotaClinica.create({
      citaId,
      pacienteId,
      fisioterapeutaId,
      subjetivo: subjetivo || null,
      objetivo: objetivo || null,
      analisis: analisis || null,
      plan: plan || null
    });
  }

  static async listarNotasSoapDePaciente(pacienteId) {
    return NotaClinica.findAll({
      where: { pacienteId },
      include: [
        {
          model: Cita,
          as: 'cita',
          attributes: ['id', 'fechaHoraInicio', 'tipo', 'estado']
        },
        {
          model: Usuario,
          as: 'fisioterapeuta',
          attributes: ['id', 'nombre', 'numColegiado']
        }
      ],
      order: [['createdAt', 'DESC']]
    });
  }
}

module.exports = AgendaRepository;
