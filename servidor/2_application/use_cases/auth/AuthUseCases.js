const AppError = require('../../errors/AppError');
const UsuarioRepository = require('../../../4_infrastructure/persistence/UsuarioRepository');
const TokenService = require('../../../4_infrastructure/services/TokenService');
const AuditService = require('../../../4_infrastructure/services/AuditService');
const EmailService = require('../../../4_infrastructure/services/EmailService');
const env = require('../../../4_infrastructure/database/env');

function serializarUsuario(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    numColegiado: usuario.numColegiado || null,
    especialidad: usuario.especialidad || null,
    consentimientoRgpdAt: usuario.consentimientoRgpdAt || null
  };
}

class AuthUseCases {
  /**
   * Registro público exclusivo para pacientes con consentimiento RGPD obligatorio (Art. 9).
   * Cierra de raíz V-01: un usuario anónimo jamás puede asignarse rol 'fisioterapeuta' ni 'admin'.
   */
  static async registrarPaciente({ nombre, email, password, consentimientoRgpd, ip }) {
    if (consentimientoRgpd !== true) {
      throw new AppError(
        'Debes aceptar expresamente el consentimiento de tratamiento de datos de salud (RGPD).',
        400
      );
    }

    const existente = await UsuarioRepository.findByEmail(email);
    if (existente) {
      throw new AppError('El email introducido ya está registrado.', 400);
    }

    const nuevoUsuario = await UsuarioRepository.create({
      nombre: nombre.trim(),
      email,
      password,
      rol: 'paciente',
      activo: true,
      consentimientoRgpdAt: new Date()
    });

    await AuditService.registrar({
      actorId: nuevoUsuario.id,
      actorRol: 'paciente',
      accion: 'REGISTER_PACIENTE_RGPD',
      entidad: 'Usuario',
      entidadId: nuevoUsuario.id,
      detalles: { consentimientoRgpd: true },
      ip
    });

    return serializarUsuario(nuevoUsuario);
  }

  /**
   * Inicio de sesión con verificación asíncrona de Bcrypt, control de cuenta activa
   * y emisión dual: Access Token corto + Refresh Token opaco (guardado hasheado en BD).
   */
  static async login({ email, password, ip, userAgent }) {
    const usuario = await UsuarioRepository.findByEmail(email);

    if (!usuario) {
      await AuditService.registrar({
        accion: 'AUTH_LOGIN_FAILED',
        entidad: 'Usuario',
        detalles: { motivo: 'email_inexistente', email },
        ip
      });
      throw new AppError('Email o contraseña incorrectos.', 400);
    }

    if (!usuario.activo) {
      await AuditService.registrar({
        actorId: usuario.id,
        actorRol: usuario.rol,
        accion: 'AUTH_LOGIN_BLOCKED_INACTIVE',
        entidad: 'Usuario',
        entidadId: usuario.id,
        ip
      });
      throw new AppError('Esta cuenta se encuentra desactivada. Contacta con administración.', 403);
    }

    const passwordCorrecta = await usuario.validarPassword(password);
    if (!passwordCorrecta) {
      await AuditService.registrar({
        actorId: usuario.id,
        actorRol: usuario.rol,
        accion: 'AUTH_LOGIN_FAILED',
        entidad: 'Usuario',
        entidadId: usuario.id,
        detalles: { motivo: 'password_incorrecta' },
        ip
      });
      throw new AppError('Email o contraseña incorrectos.', 400);
    }

    const accessToken = TokenService.signAccessToken(usuario);
    const rawRefreshToken = TokenService.generateOpaqueToken();
    const tokenHash = TokenService.hashToken(rawRefreshToken);

    await UsuarioRepository.createRefreshToken({
      usuarioId: usuario.id,
      tokenHash,
      expiresAt: TokenService.getRefreshExpiryDate(),
      ip,
      userAgent
    });

    await AuditService.registrar({
      actorId: usuario.id,
      actorRol: usuario.rol,
      accion: 'AUTH_LOGIN_SUCCESS',
      entidad: 'Usuario',
      entidadId: usuario.id,
      ip
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      usuario: serializarUsuario(usuario)
    };
  }

  /**
   * Rotación de Refresh Token (Refresh Token Rotation):
   * Invalida el token usado, detecta posible robo si ya estaba revocado y emite uno nuevo.
   */
  static async refreshSession({ rawRefreshToken, ip, userAgent }) {
    if (!rawRefreshToken) {
      throw new AppError('No existe sesión renovable activa.', 401);
    }

    const tokenHash = TokenService.hashToken(rawRefreshToken);
    const storedToken = await UsuarioRepository.findRefreshTokenByHash(tokenHash);

    if (!storedToken || !storedToken.usuario) {
      throw new AppError('Sesión inválida. Inicia sesión de nuevo.', 401);
    }

    // Detección de reutilización de Refresh Token (posible sustracción de cookie)
    if (storedToken.revokedAt) {
      await UsuarioRepository.revokeAllUserRefreshTokens(storedToken.usuarioId);
      await AuditService.registrar({
        actorId: storedToken.usuarioId,
        actorRol: storedToken.usuario.rol,
        accion: 'SECURITY_REFRESH_REUSE_DETECTED',
        entidad: 'RefreshToken',
        entidadId: storedToken.id,
        ip
      });
      throw new AppError('Sesión revocada por seguridad. Por favor, inicia sesión de nuevo.', 401);
    }

    if (new Date(storedToken.expiresAt) < new Date() || !storedToken.usuario.activo) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      throw new AppError('La sesión ha expirado. Inicia sesión nuevamente.', 401);
    }

    const nuevoRawRefresh = TokenService.generateOpaqueToken();
    const nuevoHash = TokenService.hashToken(nuevoRawRefresh);

    storedToken.revokedAt = new Date();
    storedToken.replacedByTokenHash = nuevoHash;
    await storedToken.save();

    await UsuarioRepository.createRefreshToken({
      usuarioId: storedToken.usuario.id,
      tokenHash: nuevoHash,
      expiresAt: TokenService.getRefreshExpiryDate(),
      ip,
      userAgent
    });

    const accessToken = TokenService.signAccessToken(storedToken.usuario);

    return {
      accessToken,
      refreshToken: nuevoRawRefresh,
      usuario: serializarUsuario(storedToken.usuario)
    };
  }

  static async logout({ rawRefreshToken, ip }) {
    if (rawRefreshToken) {
      const tokenHash = TokenService.hashToken(rawRefreshToken);
      const storedToken = await UsuarioRepository.findRefreshTokenByHash(tokenHash);
      if (storedToken && !storedToken.revokedAt) {
        storedToken.revokedAt = new Date();
        await storedToken.save();
        await AuditService.registrar({
          actorId: storedToken.usuarioId,
          actorRol: storedToken.usuario?.rol || null,
          accion: 'AUTH_LOGOUT',
          entidad: 'Usuario',
          entidadId: storedToken.usuarioId,
          ip
        });
      }
    }
  }

  static async obtenerPerfil(usuarioId) {
    const usuario = await UsuarioRepository.findById(usuarioId);
    if (!usuario || !usuario.activo) {
      throw new AppError('Usuario no encontrado.', 404);
    }
    return serializarUsuario(usuario);
  }

  /**
   * Actualización de perfil (cierra V-08):
   * Si cambia contraseña o email, exige validar la contraseña actual (`currentPassword`).
   */
  static async actualizarPerfil({ usuarioId, nombre, email, currentPassword, password, ip }) {
    const usuario = await UsuarioRepository.findById(usuarioId);
    if (!usuario || !usuario.activo) {
      throw new AppError('Usuario no encontrado.', 404);
    }

    const emailNormalizado = email ? email.toLowerCase().trim() : usuario.email;
    const cambiaEmail = emailNormalizado !== usuario.email;
    const cambiaPassword = Boolean(password);

    if (cambiaEmail || cambiaPassword) {
      if (!currentPassword) {
        throw new AppError(
          'Debes introducir tu contraseña actual para modificar el email o la contraseña.',
          400
        );
      }
      const claveValida = await usuario.validarPassword(currentPassword);
      if (!claveValida) {
        throw new AppError('La contraseña actual no es correcta.', 400);
      }
    }

    if (cambiaEmail) {
      const enUso = await UsuarioRepository.findByEmail(emailNormalizado);
      if (enUso && enUso.id !== usuario.id) {
        throw new AppError('El email ya está en uso por otra cuenta.', 400);
      }
      usuario.email = emailNormalizado;
    }

    if (nombre) {
      usuario.nombre = nombre.trim();
    }

    if (cambiaPassword) {
      usuario.password = password;
      await UsuarioRepository.revokeAllUserRefreshTokens(usuario.id);
    }

    await usuario.save();

    await AuditService.registrar({
      actorId: usuario.id,
      actorRol: usuario.rol,
      accion: 'UPDATE_PROFILE',
      entidad: 'Usuario',
      entidadId: usuario.id,
      detalles: { cambiaEmail, cambiaPassword },
      ip
    });

    return serializarUsuario(usuario);
  }

  /**
   * Solicitud de recuperación de contraseña sin revelar existencia de email (anti-enumeración).
   */
  static async solicitarRecuperacionPassword({ email, ip }) {
    const usuario = await UsuarioRepository.findByEmail(email);
    if (!usuario || !usuario.activo) {
      return;
    }

    const rawResetToken = TokenService.generateOpaqueToken(32);
    const tokenHash = TokenService.hashToken(rawResetToken);
    const expira = new Date(Date.now() + 30 * 60 * 1000); // 30 minutos

    usuario.resetPasswordTokenHash = tokenHash;
    usuario.resetPasswordExpiresAt = expira;
    await usuario.save();

    const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawResetToken}`;
    await EmailService.enviarRecuperacionPassword(usuario.email, usuario.nombre, resetUrl);

    await AuditService.registrar({
      actorId: usuario.id,
      actorRol: usuario.rol,
      accion: 'AUTH_PASSWORD_RESET_REQUESTED',
      entidad: 'Usuario',
      entidadId: usuario.id,
      ip
    });
  }

  static async resetearPassword({ token, password, ip }) {
    const tokenHash = TokenService.hashToken(token);
    const usuario = await UsuarioRepository.findByResetTokenHash(tokenHash);

    if (
      !usuario ||
      !usuario.activo ||
      !usuario.resetPasswordExpiresAt ||
      new Date(usuario.resetPasswordExpiresAt) < new Date()
    ) {
      throw new AppError('El enlace de recuperación no es válido o ha caducado.', 400);
    }

    usuario.password = password;
    usuario.resetPasswordTokenHash = null;
    usuario.resetPasswordExpiresAt = null;
    await usuario.save();

    await UsuarioRepository.revokeAllUserRefreshTokens(usuario.id);

    await AuditService.registrar({
      actorId: usuario.id,
      actorRol: usuario.rol,
      accion: 'AUTH_PASSWORD_RESET_COMPLETED',
      entidad: 'Usuario',
      entidadId: usuario.id,
      ip
    });
  }
}

module.exports = AuthUseCases;
