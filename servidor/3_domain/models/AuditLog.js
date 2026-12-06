const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class AuditLog extends Model {}

AuditLog.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    actorId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    actorRol: {
      type: DataTypes.STRING,
      allowNull: true
    },
    accion: {
      type: DataTypes.STRING,
      allowNull: false
    },
    entidad: {
      type: DataTypes.STRING,
      allowNull: false
    },
    entidadId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    detalles: {
      type: DataTypes.JSON,
      allowNull: true
    },
    ip: {
      type: DataTypes.STRING,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName: 'AuditLog',
    tableName: 'audit_logs',
    updatedAt: false
  }
);

module.exports = AuditLog;
