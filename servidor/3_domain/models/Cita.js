const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class Cita extends Model {}

Cita.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    fechaHoraInicio: {
      type: DataTypes.DATE,
      allowNull: false
    },
    fechaHoraFin: {
      type: DataTypes.DATE,
      allowNull: false
    },
    estado: {
      type: DataTypes.ENUM('pendiente', 'confirmada', 'completada', 'no_asistio', 'cancelada'),
      allowNull: false,
      defaultValue: 'confirmada'
    },
    motivo: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    tipo: {
      type: DataTypes.ENUM(
        'Valoración Inicial',
        'Masaje Deportivo',
        'Masaje Relajante',
        'Rehabilitación',
        'Punción Seca'
      ),
      allowNull: false,
      defaultValue: 'Rehabilitación'
    },
    canceladaPorId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    motivoCancelacion: {
      type: DataTypes.STRING,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName: 'Cita'
  }
);

module.exports = Cita;
