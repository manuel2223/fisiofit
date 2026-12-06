const { z } = require('zod');

const TIPOS_SESION = [
  'Valoración Inicial',
  'Masaje Deportivo',
  'Masaje Relajante',
  'Rehabilitación',
  'Punción Seca'
];

const ESTADOS_CITA = ['pendiente', 'confirmada', 'completada', 'no_asistio', 'cancelada'];

const reservarCitaSchema = z.object({
  fisioId: z.coerce.number().int().positive('Selecciona un fisioterapeuta válido.'),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD).')
    .optional(),
  hora: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Formato de hora inválido (HH:mm).')
    .optional(),
  fechaHoraInicio: z.string().optional(),
  fechaHoraFin: z.string().optional(),
  tipo: z.enum(TIPOS_SESION, { error: 'Selecciona un tipo de sesión válido.' }),
  motivo: z.string().trim().max(1000, 'El motivo no puede superar los 1000 caracteres.').nullable().optional()
});

const cambiarEstadoCitaSchema = z.object({
  estado: z.enum(ESTADOS_CITA, { error: 'Estado de cita inválido.' }),
  motivoCancelacion: z.string().trim().max(255).nullable().optional()
});

const bloqueoAgendaSchema = z.object({
  fechaInicio: z.string().min(10, 'Indica la fecha/hora de inicio del bloqueo.'),
  fechaFin: z.string().min(10, 'Indica la fecha/hora de fin del bloqueo.'),
  motivo: z.string().trim().min(2, 'Especifica un motivo breve (ej. Vacaciones, Festivo).').max(150),
  todoElDia: z.boolean().optional().default(true)
});

const notaSoapSchema = z.object({
  subjetivo: z.string().trim().max(3000).nullable().optional(),
  objetivo: z.string().trim().max(3000).nullable().optional(),
  analisis: z.string().trim().max(3000).nullable().optional(),
  plan: z.string().trim().max(3000).nullable().optional(),
  marcarCompletada: z.boolean().optional().default(false)
});

module.exports = {
  reservarCitaSchema,
  cambiarEstadoCitaSchema,
  bloqueoAgendaSchema,
  notaSoapSchema
};
