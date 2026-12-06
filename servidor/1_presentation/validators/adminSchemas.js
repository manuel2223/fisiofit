const { z } = require('zod');

const crearFisioSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.').max(100),
  email: z.string().trim().email('Introduce un email corporativo válido.'),
  password: z
    .string()
    .min(8, 'La contraseña inicial debe tener al menos 8 caracteres.')
    .max(72),
  numColegiado: z
    .string()
    .trim()
    .min(3, 'El número de colegiado es obligatorio (mín. 3 caracteres).')
    .max(40),
  especialidad: z.string().trim().max(100).optional()
});

const actualizarUsuarioSchema = z.object({
  nombre: z.string().trim().min(2).max(100).optional(),
  numColegiado: z.string().trim().max(40).nullable().optional(),
  especialidad: z.string().trim().max(100).nullable().optional(),
  activo: z.boolean().optional()
});

const asignarPacienteFisioSchema = z.object({
  pacienteId: z.coerce.number().int().positive('Paciente inválido.'),
  fisioterapeutaId: z.coerce.number().int().positive('Fisioterapeuta inválido.'),
  reemplazarAnteriores: z.boolean().optional().default(false)
});

const ejercicioOficialSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre del ejercicio es obligatorio.').max(150),
  descripcion: z.string().trim().max(2000).nullable().optional(),
  videoUrl: z
    .string()
    .trim()
    .url('La URL del vídeo o GIF no es válida.')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  categoriaId: z.coerce.number().int().positive('Selecciona una categoría válida.'),
  reglasPostura: z.any().nullable().optional()
});

const categoriaSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre de la categoría es demasiado corto.').max(80)
});

module.exports = {
  crearFisioSchema,
  actualizarUsuarioSchema,
  asignarPacienteFisioSchema,
  ejercicioOficialSchema,
  categoriaSchema
};
