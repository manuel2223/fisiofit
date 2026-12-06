const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class PacienteFisio extends Model {}

PacienteFisio.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    pacienteId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    fisioterapeutaId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    origen: {
      type: DataTypes.ENUM('reserva', 'manual_admin', 'manual_fisio'),
      allowNull: false,
      defaultValue: 'reserva'
    },
    activo: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  },
  {
    sequelize,
    modelName: 'PacienteFisio',
    tableName: 'paciente_fisios',
    indexes: [
      {
        unique: true,
        fields: ['pacienteId', 'fisioterapeutaId']
      }
    ]
  }
);

module.exports = PacienteFisio;
