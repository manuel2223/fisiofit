const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../database/env');

class TokenService {
  static hashToken(rawToken) {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  static generateOpaqueToken(bytes = 48) {
    return crypto.randomBytes(bytes).toString('hex');
  }

  static signAccessToken(usuario) {
    const payload = {
      usuario: {
        id: usuario.id,
        rol: usuario.rol
      }
    };
    return jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRES
    });
  }

  static verifyAccessToken(token) {
    return jwt.verify(token, env.JWT_SECRET);
  }

  static getRefreshExpiryDate() {
    const expires = new Date();
    expires.setDate(expires.getDate() + env.JWT_REFRESH_DAYS);
    return expires;
  }
}

module.exports = TokenService;
