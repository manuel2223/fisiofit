const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class Rutina extends Model {}

Rutina.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    nombre: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'Rutina de seguimiento'
    },
    descripcion: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    frecuenciaSemanal: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: '3 sesiones / semana'
    },
    activa: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  },
  {
    sequelize,
    modelName: 'Rutina'
  }
);

module.exports = Rutina;
