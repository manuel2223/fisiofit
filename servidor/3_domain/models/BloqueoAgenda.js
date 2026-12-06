const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class BloqueoAgenda extends Model {}

BloqueoAgenda.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    fisioterapeutaId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    fechaInicio: {
      type: DataTypes.DATE,
      allowNull: false
    },
    fechaFin: {
      type: DataTypes.DATE,
      allowNull: false
    },
    motivo: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'Ausencia programada'
    },
    todoElDia: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  },
  {
    sequelize,
    modelName: 'BloqueoAgenda',
    tableName: 'bloqueo_agendas'
  }
);

module.exports = BloqueoAgenda;
