const { Usuario, RefreshToken } = require('../../3_domain/models');

class UsuarioRepository {
  static async findByEmail(email) {
    return Usuario.findOne({ where: { email: email.toLowerCase().trim() } });
  }

  static async findById(id, options = {}) {
    return Usuario.findByPk(id, options);
  }

  static async findByResetTokenHash(tokenHash) {
    return Usuario.findOne({ where: { resetPasswordTokenHash: tokenHash } });
  }

  static async create(datos) {
    return Usuario.create({
      ...datos,
      email: datos.email.toLowerCase().trim()
    });
  }

  static async findActiveFisiosPublic() {
    return Usuario.findAll({
      where: { rol: 'fisioterapeuta', activo: true },
      attributes: ['id', 'nombre', 'especialidad', 'numColegiado'],
      order: [['nombre', 'ASC']]
    });
  }

  static async createRefreshToken({ usuarioId, tokenHash, expiresAt, ip, userAgent }) {
    return RefreshToken.create({
      usuarioId,
      tokenHash,
      expiresAt,
      ip,
      userAgent
    });
  }

  static async findRefreshTokenByHash(tokenHash) {
    return RefreshToken.findOne({
      where: { tokenHash },
      include: [{ model: Usuario, as: 'usuario' }]
    });
  }

  static async revokeAllUserRefreshTokens(usuarioId) {
    return RefreshToken.update(
      { revokedAt: new Date() },
      { where: { usuarioId, revokedAt: null } }
    );
  }
}

module.exports = UsuarioRepository;
