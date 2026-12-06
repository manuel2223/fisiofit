const { z } = require('zod');

const registroSchema = z
  .object({
    nombre: z
      .string({ error: 'El nombre es obligatorio.' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres.')
      .max(100, 'El nombre es demasiado largo.'),
    email: z
      .string({ error: 'El email es obligatorio.' })
      .trim()
      .email('El formato del email no es válido.'),
    password: z
      .string({ error: 'La contraseña es obligatoria.' })
      .min(8, 'La contraseña debe tener al menos 8 caracteres.')
      .max(72, 'La contraseña no puede superar los 72 caracteres.'),
    consentimientoRgpd: z.literal(true, {
      error: 'Debes aceptar el consentimiento de protección de datos de salud (RGPD).'
    })
  })
  .strict({
    error: 'Campos no permitidos en el registro público.'
  });

const loginSchema = z.object({
  email: z
    .string({ error: 'El email es obligatorio.' })
    .trim()
    .email('El formato del email no es válido.'),
  password: z.string({ error: 'La contraseña es obligatoria.' }).min(1, 'Introduce tu contraseña.')
});

const updatePerfilSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.').max(100).optional(),
  email: z.string().trim().email('El formato del email no es válido.').optional(),
  currentPassword: z.string().optional(),
  password: z
    .string()
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres.')
    .max(72)
    .optional()
    .or(z.literal('').transform(() => undefined))
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Introduce un email válido.')
});

const resetPasswordSchema = z.object({
  token: z.string().min(20, 'Token de recuperación inválido.'),
  password: z
    .string()
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres.')
    .max(72)
});

module.exports = {
  registroSchema,
  loginSchema,
  updatePerfilSchema,
  forgotPasswordSchema,
  resetPasswordSchema
};
