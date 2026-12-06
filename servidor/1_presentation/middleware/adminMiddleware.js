module.exports = function adminMiddleware(req, res, next) {
  if (!req.usuario || req.usuario.rol !== 'admin') {
    return res.status(403).json({ msg: 'Acceso denegado. Se requiere rol de administrador.' });
  }
  next();
};
