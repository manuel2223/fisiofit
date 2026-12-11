const { Op } = require('sequelize');
const sequelize = require('../database/db');
const {
  Usuario,
  Cita,
  Rutina,
  Ejercicio,
  EjercicioBiblioteca,
  Categoria,
  Resultado,
  Disponibilidad,
  PacienteFisio,
  NotaClinica
} = require('../../3_domain/models');

class FisioRepository {
  static async tieneVinculoActivo(fisioterapeutaId, pacienteId) {
    const vinculo = await PacienteFisio.findOne({
      where: { fisioterapeutaId, pacienteId, activo: true }
    });
    return Boolean(vinculo);
  }

  static async asegurarVinculo({ pacienteId, fisioterapeutaId, origen = 'reserva' }) {
    const existente = await PacienteFisio.findOne({
      where: { pacienteId, fisioterapeutaId }
    });
    if (existente) {
      if (!existente.activo) {
        existente.activo = true;
        existente.origen = origen;
        await existente.save();
      }
      return existente;
    }
    return PacienteFisio.create({
      pacienteId,
      fisioterapeutaId,
      origen,
      activo: true
    });
  }

  static async listarMisPacientes(fisioterapeutaId) {
    const vinculos = await PacienteFisio.findAll({
      where: { fisioterapeutaId, activo: true },
      include: [
        {
          model: Usuario,
          as: 'paciente',
          where: { rol: 'paciente', activo: true },
          attributes: ['id', 'nombre', 'email', 'createdAt']
        }
      ],
      order: [[{ model: Usuario, as: 'paciente' }, 'nombre', 'ASC']]
    });

    return vinculos.map((v) => ({
      ...v.paciente.toJSON(),
      origenVinculo: v.origen,
      vinculadoDesde: v.createdAt
    }));
  }

  static async buscarPacienteActivoPorId(pacienteId) {
    return Usuario.findOne({
      where: { id: pacienteId, rol: 'paciente' },
      attributes: ['id', 'nombre', 'email', 'activo', 'consentimientoRgpdAt', 'createdAt']
    });
  }

  static async listarMisCitas(fisioterapeutaId) {
    return Cita.findAll({
      where: { fisioterapeutaId },
      include: [
        { model: Usuario, as: 'paciente', attributes: ['id', 'nombre', 'email'] },
        { model: NotaClinica, as: 'notaClinica', required: false }
      ],
      order: [['fechaHoraInicio', 'ASC']]
    });
  }

  static async calcularMisStats(fisioterapeutaId) {
    const ahora = new Date();
    const inicioDia = new Date(ahora);
    inicioDia.setHours(0, 0, 0, 0);
    const finDia = new Date(ahora);
    finDia.setHours(23, 59, 59, 999);

    const citasHoy = await Cita.count({
      where: {
        fisioterapeutaId,
        fechaHoraInicio: { [Op.between]: [inicioDia, finDia] },
        estado: { [Op.in]: ['confirmada', 'completada'] }
      }
    });

    const totalPacientes = await PacienteFisio.count({
      where: { fisioterapeutaId, activo: true }
    });

    // Cálculo limpio Lunes..Domingo sin mutar fechas ni fallar en domingo (getDay() === 0)
    const diaSemanaActual = ahora.getDay();
    const desplazamientoALunes = diaSemanaActual === 0 ? -6 : 1 - diaSemanaActual;
    const primerDiaSemana = new Date(ahora);
    primerDiaSemana.setDate(ahora.getDate() + desplazamientoALunes);
    primerDiaSemana.setHours(0, 0, 0, 0);

    const ultimoDiaSemana = new Date(primerDiaSemana);
    ultimoDiaSemana.setDate(primerDiaSemana.getDate() + 6);
    ultimoDiaSemana.setHours(23, 59, 59, 999);

    const citasSemana = await Cita.findAll({
      where: {
        fisioterapeutaId,
        fechaHoraInicio: { [Op.between]: [primerDiaSemana, ultimoDiaSemana] },
        estado: { [Op.not]: 'cancelada' }
      },
      attributes: ['fechaHoraInicio']
    });

    const diasGrafico = [
      { name: 'Lun', citas: 0 },
      { name: 'Mar', citas: 0 },
      { name: 'Mié', citas: 0 },
      { name: 'Jue', citas: 0 },
      { name: 'Vie', citas: 0 },
      { name: 'Sáb', citas: 0 },
      { name: 'Dom', citas: 0 }
    ];

    citasSemana.forEach((cita) => {
      const fecha = new Date(cita.fechaHoraInicio);
      let diaIndex = fecha.getDay() - 1;
      if (diaIndex === -1) diaIndex = 6;
      if (diasGrafico[diaIndex]) diasGrafico[diaIndex].citas += 1;
    });

    const citasPorTipoRaw = await Cita.findAll({
      where: {
        fisioterapeutaId,
        estado: { [Op.not]: 'cancelada' }
      },
      attributes: ['tipo', [sequelize.fn('COUNT', sequelize.col('id')), 'total']],
      group: ['tipo']
    });

    const graficoTipos = citasPorTipoRaw.map((item) => ({
      name: item.tipo,
      value: parseInt(item.getDataValue('total'), 10)
    }));

    // Alertas clínicas EVA >= 7 pendientes sobre pacientes de mi cartera
    const misVinculos = await PacienteFisio.findAll({
      where: { fisioterapeutaId, activo: true },
      attributes: ['pacienteId']
    });
    const misPacientesIds = misVinculos.map((v) => v.pacienteId);

    const alertasPendientes =
      misPacientesIds.length > 0
        ? await Resultado.count({
            where: {
              pacienteId: { [Op.in]: misPacientesIds },
              dolorEva: { [Op.gte]: 7 },
              alertaRevisada: false
            }
          })
        : 0;

    return {
      citasHoy,
      totalPacientes,
      alertasPendientes,
      graficoSemanal: diasGrafico,
      graficoTipos
    };
  }

  static async listarBibliotecaParaFisio(fisioterapeutaId) {
    const ejercicios = await EjercicioBiblioteca.findAll({
      where: {
        [Op.or]: [{ fisioterapeutaId }, { fisioterapeutaId: null }]
      },
      include: [{ model: Categoria, as: 'categoria', attributes: ['id', 'nombre'] }],
      order: [['nombre', 'ASC']]
    });

    return ejercicios.map((ej) => {
      const json = ej.toJSON();
      return {
        ...json,
        esOficial: json.fisioterapeutaId === null,
        editablePorMi: json.fisioterapeutaId === fisioterapeutaId
      };
    });
  }

  static async obtenerResultadosDePaciente(pacienteId) {
    return Resultado.findAll({
      where: { pacienteId },
      include: [
        {
          model: Ejercicio,
          attributes: ['id', 'nombreEjercicio', 'series', 'repeticiones', 'reglasPostura']
        }
      ],
      order: [['fecha', 'DESC']]
    });
  }

  static async listarMisAlertasClinicas(fisioterapeutaId, { incluirRevisadas = false } = {}) {
    const misVinculos = await PacienteFisio.findAll({
      where: { fisioterapeutaId, activo: true },
      attributes: ['pacienteId']
    });
    const misPacientesIds = misVinculos.map((v) => v.pacienteId);
    if (misPacientesIds.length === 0) {
      return [];
    }

    const whereClause = {
      pacienteId: { [Op.in]: misPacientesIds },
      dolorEva: { [Op.gte]: 7 }
    };
    if (!incluirRevisadas) {
      whereClause.alertaRevisada = false;
    }

    return Resultado.findAll({
      where: whereClause,
      include: [
        {
          model: Usuario,
          as: 'paciente',
          attributes: ['id', 'nombre', 'email']
        },
        {
          model: Ejercicio,
          attributes: ['id', 'nombreEjercicio', 'series', 'repeticiones', 'rutinaId']
        }
      ],
      order: [['fecha', 'DESC']]
    });
  }

  static async obtenerResultadoPorId(resultadoId) {
    return Resultado.findByPk(resultadoId, {
      include: [
        {
          model: Usuario,
          as: 'paciente',
          attributes: ['id', 'nombre', 'email']
        },
        {
          model: Ejercicio,
          attributes: ['id', 'nombreEjercicio']
        }
      ]
    });
  }

  static async obtenerHorario(fisioterapeutaId) {
    return Disponibilidad.findAll({
      where: { fisioterapeutaId },
      order: [['diaSemana', 'ASC']]
    });
  }

  static async reemplazarHorario(fisioterapeutaId, dias) {
    const t = await sequelize.transaction();
    try {
      await Disponibilidad.destroy({ where: { fisioterapeutaId }, transaction: t });
      const nuevosDias = dias.map((d) => ({
        diaSemana: d.diaSemana,
        horaInicio: d.horaInicio,
        horaFin: d.horaFin,
        tieneDescanso: Boolean(d.tieneDescanso),
        horaInicioDescanso: d.tieneDescanso ? d.horaInicioDescanso : null,
        horaFinDescanso: d.tieneDescanso ? d.horaFinDescanso : null,
        activo: Boolean(d.activo),
        fisioterapeutaId
      }));
      await Disponibilidad.bulkCreate(nuevosDias, { transaction: t });
      await t.commit();
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }
}

module.exports = FisioRepository;
