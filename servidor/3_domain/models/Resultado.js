const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');

class Resultado extends Model {}

Resultado.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    dificultad: {
      type: DataTypes.ENUM('Muy Fácil', 'Fácil', 'Normal', 'Difícil', 'Imposible'),
      allowNull: false
    },
    dolor: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    dolorEva: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    modoFuente: {
      type: DataTypes.ENUM('webcam', 'video_subido', 'manual'),
      allowNull: false,
      defaultValue: 'webcam'
    },
    seriesCompletadas: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    repeticionesValidas: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    repeticionesIncorrectas: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    anguloMinAlcanzado: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    anguloMaxAlcanzado: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    precisionPosturalPct: {
      type: DataTypes.FLOAT,
      allowNull: true
    },
    duracionSegundos: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    alertaRevisada: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    comentarios: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    fecha: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    modelName: 'Resultado'
  }
);

module.exports = Resultado;
