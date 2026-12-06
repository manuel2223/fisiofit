const { Model, DataTypes } = require('sequelize');
const sequelize = require('../../4_infrastructure/database/db');
const bcrypt = require('bcryptjs');

class Usuario extends Model {
  async validarPassword(password) {
    return bcrypt.compare(password, this.password);
  }
}

Usuario.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    nombre: {
      type: DataTypes.STRING,
      allowNull: false
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true
      }
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false
    },
    rol: {
      type: DataTypes.ENUM('admin', 'paciente', 'fisioterapeuta'),
      allowNull: false
    },
    numColegiado: {
      type: DataTypes.STRING,
      allowNull: true
    },
    especialidad: {
      type: DataTypes.STRING,
      allowNull: true
    },
    activo: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    consentimientoRgpdAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    resetPasswordTokenHash: {
      type: DataTypes.STRING,
      allowNull: true
    },
    resetPasswordExpiresAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName: 'Usuario',
    hooks: {
      beforeCreate: async (usuario) => {
        if (usuario.password && !usuario.password.startsWith('$2')) {
          const salt = await bcrypt.genSalt(10);
          usuario.password = await bcrypt.hash(usuario.password, salt);
        }
      },
      beforeUpdate: async (usuario) => {
        if (usuario.changed('password') && !usuario.password.startsWith('$2')) {
          const salt = await bcrypt.genSalt(10);
          usuario.password = await bcrypt.hash(usuario.password, salt);
        }
      }
    }
  }
);

module.exports = Usuario;
