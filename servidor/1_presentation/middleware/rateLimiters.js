const rateLimit = require('express-rate-limit');
const env = require('../../4_infrastructure/database/env');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: env.IS_TEST ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    msg: 'Demasiados intentos seguidos. Por seguridad, espera unos minutos antes de volver a intentarlo.'
  }
});

module.exports = { authLimiter };
