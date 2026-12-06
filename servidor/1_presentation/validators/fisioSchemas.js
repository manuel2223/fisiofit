const { z } = require('zod');

const vincularEmailSchema = z.object({
  email: z.string().trim().email('Introduce un correo electrónico válido.')
});

const ejercicioFisioSchema = z.object({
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

const duplicarEjercicioSchema = z.object({
  nuevoNombre: z.string().trim().min(2).max(150).optional()
});

const feedbackResultadoSchema = z.object({
  ejercicioId: z.coerce.number().int().positive('Ejercicio inválido.'),
  dificultad: z.enum(['Muy Fácil', 'Fácil', 'Normal', 'Difícil', 'Imposible']),
  dolor: z.boolean().optional(),
  dolorEva: z.coerce.number().int().min(0).max(10).optional(),
  modoFuente: z.enum(['webcam', 'video_subido', 'manual']).optional(),
  seriesCompletadas: z.coerce.number().int().min(0).optional(),
  repeticionesValidas: z.coerce.number().int().min(0).optional(),
  repeticionesIncorrectas: z.coerce.number().int().min(0).optional(),
  anguloMinAlcanzado: z.coerce.number().nullable().optional(),
  anguloMaxAlcanzado: z.coerce.number().nullable().optional(),
  precisionPosturalPct: z.coerce.number().min(0).max(100).nullable().optional(),
  duracionSegundos: z.coerce.number().int().min(0).optional(),
  comentarios: z.string().trim().max(1500).nullable().optional()
});

module.exports = {
  vincularEmailSchema,
  ejercicioFisioSchema,
  duplicarEjercicioSchema,
  feedbackResultadoSchema
};
