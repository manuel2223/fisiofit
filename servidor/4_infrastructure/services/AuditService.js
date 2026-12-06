const { AuditLog } = require('../../3_domain/models');

class AuditService {
  /**
   * Registra un evento de auditoría (cumplimiento RGPD Art. 9 y seguridad).
   * Nunca interrumpe el flujo principal si ocurre un fallo de escritura de log.
   */
  static async registrar({
    actorId = null,
    actorRol = null,
    accion,
    entidad,
    entidadId = null,
    detalles = null,
    ip = null
  }) {
    try {
      await AuditLog.create({
        actorId,
        actorRol,
        accion,
        entidad,
        entidadId,
        detalles,
        ip
      });
    } catch (error) {
      console.error('⚠️ Error no bloqueante en AuditService:', error.message);
    }
  }
}

module.exports = AuditService;
