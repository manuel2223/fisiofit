const express = require('express');
const router = express.Router();
const env = require('../../4_infrastructure/database/env');
const AuthUseCases = require('../../2_application/use_cases/auth/AuthUseCases');
const UsuarioRepository = require('../../4_infrastructure/persistence/UsuarioRepository');
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { authLimiter } = require('../middleware/rateLimiters');
const {
  registroSchema,
  loginSchema,
  updatePerfilSchema,
  forgotPasswordSchema,
  resetPasswordSchema
} = require('../validators/authSchemas');

const REFRESH_COOKIE_NAME = 'fisiofit_refresh';

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: env.JWT_REFRESH_DAYS * 24 * 60 * 60 * 1000
  };
}

function handleControllerError(res, error, fallbackMsg = 'Error interno del servidor.') {
  if (error.name === 'AppError') {
    return res.status(error.statusCode).json({ msg: error.message });
  }
  console.error('Error no controlado en /api/auth:', error);
  return res.status(500).json({ msg: fallbackMsg });
}

router.get('/', (req, res) => {
  res.json({ msg: 'Servicio de Autenticación FisioFit activo.' });
});

// POST /api/auth/registro (Público — crea exclusivamente pacientes con consentimiento RGPD)
router.post('/registro', authLimiter, validate(registroSchema), async (req, res) => {
  try {
    const usuario = await AuthUseCases.registrarPaciente({
      ...req.body,
      ip: req.ip
    });
    return res.status(201).json({
      msg: 'Cuenta de paciente creada exitosamente.',
      usuario
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  try {
    const { accessToken, refreshToken, usuario } = await AuthUseCases.login({
      email: req.body.email,
      password: req.body.password,
      ip: req.ip,
      userAgent: req.get('user-agent') || null
    });

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());

    return res.json({
      token: accessToken,
      rol: usuario.rol,
      usuario
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// POST /api/auth/refresh (Renovación silenciosa mediante Cookie HttpOnly con rotación)
router.post('/refresh', async (req, res) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const { accessToken, refreshToken, usuario } = await AuthUseCases.refreshSession({
      rawRefreshToken,
      ip: req.ip,
      userAgent: req.get('user-agent') || null
    });

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());

    return res.json({
      token: accessToken,
      rol: usuario.rol,
      usuario
    });
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return handleControllerError(res, error);
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await AuthUseCases.logout({ rawRefreshToken, ip: req.ip });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return res.json({ msg: 'Sesión cerrada correctamente.' });
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), async (req, res) => {
  try {
    await AuthUseCases.solicitarRecuperacionPassword({
      email: req.body.email,
      ip: req.ip
    });
    return res.json({
      msg: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.'
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), async (req, res) => {
  try {
    await AuthUseCases.resetearPassword({
      token: req.body.token,
      password: req.body.password,
      ip: req.ip
    });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    return res.json({ msg: 'Contraseña restablecida con éxito. Ya puedes iniciar sesión.' });
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const usuario = await AuthUseCases.obtenerPerfil(req.usuario.id);
    return res.json(usuario);
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// PUT /api/auth/me
router.put('/me', authMiddleware, validate(updatePerfilSchema), async (req, res) => {
  try {
    const usuario = await AuthUseCases.actualizarPerfil({
      usuarioId: req.usuario.id,
      ...req.body,
      ip: req.ip
    });
    return res.json({
      msg: 'Datos actualizados correctamente.',
      usuario
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
});

// GET /api/auth/fisioterapeutas (Solo fisioterapeutas activos)
router.get('/fisioterapeutas', authMiddleware, async (req, res) => {
  try {
    const fisios = await UsuarioRepository.findActiveFisiosPublic();
    return res.json(fisios);
  } catch (error) {
    return handleControllerError(res, error, 'Error al cargar fisioterapeutas.');
  }
});

module.exports = router;
