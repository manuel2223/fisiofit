/**
 * Middleware reutilizable de validación con Zod.
 * - Si los datos son válidos, sustituye req.body por el objeto limpio (evita Mass Assignment).
 * - Si fallan, responde 400 con el primer mensaje legible para la UI.
 */
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues?.[0];
      const msg = firstIssue?.message || 'Datos de entrada no válidos.';
      return res.status(400).json({
        msg,
        errores: result.error.issues.map((i) => ({
          campo: i.path.join('.'),
          mensaje: i.message
        }))
      });
    }
    req.body = result.data;
    next();
  };
}

module.exports = validate;
