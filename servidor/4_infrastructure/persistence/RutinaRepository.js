const { Rutina, Ejercicio, Usuario, Resultado } = require('../../3_domain/models');
const sequelize = require('../database/db');

class RutinaRepository {
  static async crearRutinaConEjercicios(rutinaData, ejerciciosData) {
    const t = await sequelize.transaction();

    try {
      const nuevaRutina = await Rutina.create(rutinaData, { transaction: t });

      const ejerciciosParaCrear = ejerciciosData.map((ej) => ({
        ...ej,
        rutinaId: nuevaRutina.id
      }));

      await Ejercicio.bulkCreate(ejerciciosParaCrear, { transaction: t });

      await t.commit();
      return Rutina.findByPk(nuevaRutina.id, {
        include: [{ model: Ejercicio, as: 'ejercicios' }]
      });
    } catch (error) {
      await t.rollback();
      throw new Error(`Error al crear la rutina en el repositorio: ${error.message}`);
    }
  }

  static async obtenerRutinasDePaciente(pacienteId) {
    return Rutina.findAll({
      where: { pacienteAsignadoId: pacienteId },
      include: [
        { model: Ejercicio, as: 'ejercicios' },
        { model: Usuario, as: 'fisioterapeutaCreador', attributes: ['id', 'nombre', 'especialidad'] }
      ],
      order: [['createdAt', 'DESC']]
    });
  }

  static async obtenerEjercicioConRutina(ejercicioId) {
    return Ejercicio.findByPk(ejercicioId, {
      include: [{ model: Rutina, as: 'rutina' }]
    });
  }

  static async crearResultado(datos) {
    return Resultado.create(datos);
  }
}

module.exports = RutinaRepository;
