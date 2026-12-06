const TokenService = require('../../4_infrastructure/services/TokenService');
const { Usuario } = require('../../3_domain/models');

module.exports = async function authMiddleware(req, res, next) {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ msg: 'No hay token, permiso no válido.' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = TokenService.verifyAccessToken(token);

    const usuarioActivo = await Usuario.findByPk(decoded.usuario.id, {
      attributes: ['id', 'rol', 'activo']
    });

    if (!usuarioActivo || !usuarioActivo.activo) {
      return res.status(401).json({ msg: 'Cuenta inactiva o inexistente.' });
    }

    req.usuario = {
      id: usuarioActivo.id,
      rol: usuarioActivo.rol
    };

    next();
  } catch (error) {
    return res.status(401).json({ msg: 'Token no válido o expirado.' });
  }
};
