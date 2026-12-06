module.exports = function fisioMiddleware(req, res, next) {
  if (!req.usuario || req.usuario.rol !== 'fisioterapeuta') {
    return res.status(403).json({ msg: 'Acceso denegado. Se requiere rol de fisioterapeuta.' });
  }
  next();
};
