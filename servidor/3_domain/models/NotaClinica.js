const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class NotaClinica extends Model {}

NotaClinica.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    citaId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      unique: true
    },
    pacienteId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    fisioterapeutaId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    subjetivo: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    objetivo: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    analisis: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    plan: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName: 'NotaClinica',
    tableName: 'nota_clinicas'
  }
);

module.exports = NotaClinica;
