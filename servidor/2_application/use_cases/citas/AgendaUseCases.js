const sequelize = require('../../../4_infrastructure/database/db');
const AppError = require('../../errors/AppError');
const AgendaRepository = require('../../../4_infrastructure/persistence/AgendaRepository');
const FisioRepository = require('../../../4_infrastructure/persistence/FisioRepository');
const UsuarioRepository = require('../../../4_infrastructure/persistence/UsuarioRepository');
const EmailService = require('../../../4_infrastructure/services/EmailService');
const AuditService = require('../../../4_infrastructure/services/AuditService');
const { Cita } = require('../../../3_domain/models');
const {
  getMadridParts,
  madridDateTimeToUtc,
  getMadridDayBounds,
  timeToMinutes,
  minutesToTime
} = require('../../utils/madridTime');

const DURACION_SLOT_MINS = 30;

class AgendaUseCases {
  static async obtenerResumenAgendaFisio(fisioId) {
    const fisio = await UsuarioRepository.findById(fisioId);
    if (!fisio || fisio.rol !== 'fisioterapeuta' || !fisio.activo) {
      throw new AppError('Fisioterapeuta no encontrado o inactivo.', 404);
    }

    const diasActivos = await AgendaRepository.findDiasActivosFisio(fisioId);
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    const dentroDe365Dias = new Date(inicioHoy.getTime() + 365 * 24 * 60 * 60 * 1000);
    const bloqueos = await AgendaRepository.findBloqueosEnRango(fisioId, inicioHoy, dentroDe365Dias);

    return {
      fisioId,
      diasActivos,
      bloqueosProximos: bloqueos.map((b) => ({
        id: b.id,
        fechaInicio: b.fechaInicio,
        fechaFin: b.fechaFin,
        motivo: b.motivo,
        todoElDia: b.todoElDia
      }))
    };
  }

  static async calcularDisponibilidad({ fisioId, fechaStr }) {
    const fisio = await UsuarioRepository.findById(fisioId);
    if (!fisio || fisio.rol !== 'fisioterapeuta' || !fisio.activo) {
      throw new AppError('Fisioterapeuta no disponible.', 404);
    }

    const { startOfDayUtc, endOfDayUtc, diaSemana } = getMadridDayBounds(fechaStr);
    const configDia = await AgendaRepository.findDisponibilidadDia(fisioId, diaSemana);

    if (!configDia || !configDia.activo) {
      return { slots: [], ocupadas: [], motivoNoDisponible: 'Día no laborable para este profesional.' };
    }

    const [citasActivas, bloqueosDia] = await Promise.all([
      AgendaRepository.findCitasActivasEnRango(fisioId, startOfDayUtc, endOfDayUtc),
      AgendaRepository.findBloqueosEnRango(fisioId, startOfDayUtc, endOfDayUtc)
    ]);

    const finDiaSegundos = new Date(Math.floor(endOfDayUtc.getTime() / 1000) * 1000);
    const bloqueoCompleto = bloqueosDia.find(
      (b) => b.todoElDia || (b.fechaInicio <= startOfDayUtc && b.fechaFin >= finDiaSegundos)
    );
    if (bloqueoCompleto) {
      return {
        slots: [],
        ocupadas: [],
        motivoNoDisponible: `Sin agenda: ${bloqueoCompleto.motivo}`
      };
    }

    const slots = [];
    const ocupadasSet = new Set();

    let currentMins = timeToMinutes(configDia.horaInicio);
    const endMins = timeToMinutes(configDia.horaFin);
    const breakStart =
      configDia.tieneDescanso && configDia.horaInicioDescanso
        ? timeToMinutes(configDia.horaInicioDescanso)
        : -1;
    const breakEnd =
      configDia.tieneDescanso && configDia.horaFinDescanso
        ? timeToMinutes(configDia.horaFinDescanso)
        : -1;

    while (currentMins + DURACION_SLOT_MINS <= endMins) {
      const slotFinMins = currentMins + DURACION_SLOT_MINS;
      const pisaDescanso =
        configDia.tieneDescanso &&
        breakStart >= 0 &&
        currentMins < breakEnd &&
        slotFinMins > breakStart;

      if (!pisaDescanso) {
        const horaStr = minutesToTime(currentMins);
        const slotInicioUtc = madridDateTimeToUtc(fechaStr, horaStr);
        const slotFinUtc = new Date(slotInicioUtc.getTime() + DURACION_SLOT_MINS * 60 * 1000);

        slots.push(horaStr);

        const pisaCita = citasActivas.some(
          (c) => new Date(c.fechaHoraInicio) < slotFinUtc && new Date(c.fechaHoraFin) > slotInicioUtc
        );
        const pisaBloqueoParcial = bloqueosDia.some(
          (b) => new Date(b.fechaInicio) < slotFinUtc && new Date(b.fechaFin) > slotInicioUtc
        );

        if (pisaCita || pisaBloqueoParcial) {
          ocupadasSet.add(horaStr);
        }
      }

      currentMins += DURACION_SLOT_MINS;
    }

    return {
      slots,
      ocupadas: Array.from(ocupadasSet),
      motivoNoDisponible: null
    };
  }

  /**
   * Reserva transaccional blindada contra solapamiento (V-07), horarios cerrados,
   * vacaciones/festivos y fechas en el pasado.
   */
  static async reservarCita({
    usuarioAutenticado,
    fisioId,
    fecha,
    hora,
    fechaHoraInicio,
    tipo,
    motivo,
    ip
  }) {
    if (usuarioAutenticado.rol !== 'paciente') {
      throw new AppError('Solo las cuentas de paciente pueden reservar citas clínicas.', 403);
    }

    const [paciente, fisio] = await Promise.all([
      UsuarioRepository.findById(usuarioAutenticado.id),
      UsuarioRepository.findById(fisioId)
    ]);

    if (!paciente || !paciente.activo) {
      throw new AppError('Cuenta de paciente no válida.', 403);
    }
    if (!fisio || fisio.rol !== 'fisioterapeuta' || !fisio.activo) {
      throw new AppError('El fisioterapeuta seleccionado no está disponible.', 400);
    }

    let inicioUtc;
    let fechaMadridStr;
    let horaMadridStr;

    if (fecha && hora) {
      fechaMadridStr = fecha;
      horaMadridStr = hora;
      inicioUtc = madridDateTimeToUtc(fecha, hora);
    } else if (fechaHoraInicio) {
      inicioUtc = new Date(fechaHoraInicio);
      if (Number.isNaN(inicioUtc.getTime())) {
        throw new AppError('La fecha y hora de la cita no son válidas.', 400);
      }
      const madrid = getMadridParts(inicioUtc);
      fechaMadridStr = madrid.fechaStr;
      horaMadridStr = madrid.horaStr;
    } else {
      throw new AppError('Debes indicar la fecha y la hora de la cita.', 400);
    }

    const finUtc = new Date(inicioUtc.getTime() + DURACION_SLOT_MINS * 60 * 1000);

    if (inicioUtc <= new Date()) {
      throw new AppError('No se pueden reservar citas en fechas u horas ya pasadas.', 400);
    }

    const { diaSemana } = getMadridDayBounds(fechaMadridStr);
    const configDia = await AgendaRepository.findDisponibilidadDia(fisio.id, diaSemana);
    if (!configDia || !configDia.activo) {
      throw new AppError('El fisioterapeuta no pasa consulta el día seleccionado.', 400);
    }

    const slotInicioMins = timeToMinutes(horaMadridStr);
    const slotFinMins = slotInicioMins + DURACION_SLOT_MINS;
    const jornadaInicio = timeToMinutes(configDia.horaInicio);
    const jornadaFin = timeToMinutes(configDia.horaFin);

    if (slotInicioMins < jornadaInicio || slotFinMins > jornadaFin) {
      throw new AppError('La hora solicitada está fuera del horario laboral del fisioterapeuta.', 400);
    }

    if (configDia.tieneDescanso && configDia.horaInicioDescanso && configDia.horaFinDescanso) {
      const bStart = timeToMinutes(configDia.horaInicioDescanso);
      const bEnd = timeToMinutes(configDia.horaFinDescanso);
      if (slotInicioMins < bEnd && slotFinMins > bStart) {
        throw new AppError('La hora solicitada coincide con el tramo de descanso del profesional.', 400);
      }
    }

    const bloqueos = await AgendaRepository.findBloqueosEnRango(fisio.id, inicioUtc, finUtc);
    if (bloqueos.length > 0) {
      throw new AppError(
        `El profesional no está disponible en esa fecha (${bloqueos[0].motivo}).`,
        400
      );
    }

    // Transacción con bloqueo pesimista para impedir doble reserva concurrente (Race Condition)
    const t = await sequelize.transaction();
    let nuevaCita;
    try {
      const solapadasFisio = await AgendaRepository.findCitasActivasEnRango(
        fisio.id,
        inicioUtc,
        finUtc,
        t
      );
      if (solapadasFisio.length > 0) {
        throw new AppError('Esa hora ya ha sido reservada. Por favor, selecciona otro hueco.', 409);
      }

      const solapadaPaciente = await AgendaRepository.findCitaSolapadaPaciente(
        paciente.id,
        inicioUtc,
        finUtc,
        t
      );
      if (solapadaPaciente) {
        throw new AppError('Ya tienes otra cita reservada en esa misma franja horaria.', 409);
      }

      nuevaCita = await Cita.create(
        {
          pacienteId: paciente.id,
          fisioterapeutaId: fisio.id,
          fechaHoraInicio: inicioUtc,
          fechaHoraFin: finUtc,
          estado: 'confirmada',
          motivo: motivo?.trim() || null,
          tipo
        },
        { transaction: t }
      );

      await t.commit();
    } catch (error) {
      await t.rollback();
      throw error;
    }

    await FisioRepository.asegurarVinculo({
      pacienteId: paciente.id,
      fisioterapeutaId: fisio.id,
      origen: 'reserva'
    });

    await AuditService.registrar({
      actorId: paciente.id,
      actorRol: 'paciente',
      accion: 'PATIENT_BOOK_APPOINTMENT',
      entidad: 'Cita',
      entidadId: nuevaCita.id,
      detalles: { fisioId: fisio.id, fechaMadridStr, horaMadridStr, tipo },
      ip
    });

    const [y, m, d] = fechaMadridStr.split('-');
    const fechaLegible = `${d}/${m}/${y}`;

    EmailService.enviarConfirmacionCita(
      paciente.email,
      paciente.nombre,
      fechaLegible,
      horaMadridStr,
      tipo
    );
    EmailService.enviarAvisoFisio(
      paciente.nombre,
      fechaLegible,
      horaMadridStr,
      tipo,
      motivo,
      fisio.email
    );

    return nuevaCita;
  }

  /**
   * Cancelación lógica (sin DELETE físico) por parte del paciente:
   * conserva trazabilidad clínica y libera el hueco inmediatamente.
   */
  static async cancelarCitaPorPaciente({ pacienteId, citaId, motivoCancelacion, ip }) {
    const cita = await AgendaRepository.findCitaCompletaById(citaId);
    if (!cita) {
      throw new AppError('Cita no encontrada.', 404);
    }
    if (cita.pacienteId !== pacienteId) {
      throw new AppError('Acceso denegado.', 403);
    }
    if (cita.estado === 'cancelada') {
      throw new AppError('Esta cita ya se encontraba cancelada.', 400);
    }
    if (cita.estado === 'completada') {
      throw new AppError('No se puede cancelar una sesión clínica ya completada.', 400);
    }

    cita.estado = 'cancelada';
    cita.canceladaPorId = pacienteId;
    cita.motivoCancelacion = motivoCancelacion?.trim() || 'Cancelada por el paciente';
    await cita.save();

    await AuditService.registrar({
      actorId: pacienteId,
      actorRol: 'paciente',
      accion: 'PATIENT_CANCEL_APPOINTMENT',
      entidad: 'Cita',
      entidadId: cita.id,
      detalles: { fisioId: cita.fisioterapeutaId },
      ip
    });

    const madrid = getMadridParts(new Date(cita.fechaHoraInicio));
    const [y, m, d] = madrid.fechaStr.split('-');
    const fechaLegible = `${d}/${m}/${y}`;

    if (cita.paciente) {
      EmailService.enviarCancelacion(
        cita.paciente.email,
        cita.paciente.nombre,
        fechaLegible,
        madrid.horaStr,
        cita.fisioterapeuta?.email || null
      );
    }

    return cita;
  }

  static async cambiarEstadoCitaPorFisio({ fisioterapeutaId, citaId, nuevoEstado, motivoCancelacion, ip }) {
    const cita = await AgendaRepository.findCitaCompletaById(citaId);
    if (!cita) {
      throw new AppError('Cita no encontrada.', 404);
    }
    if (cita.fisioterapeutaId !== fisioterapeutaId) {
      throw new AppError('No tienes permiso para gestionar citas de otro profesional.', 403);
    }

    cita.estado = nuevoEstado;
    if (nuevoEstado === 'cancelada') {
      cita.canceladaPorId = fisioterapeutaId;
      cita.motivoCancelacion = motivoCancelacion?.trim() || 'Cancelada por el fisioterapeuta';
    }
    await cita.save();

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_UPDATE_APPOINTMENT_STATUS',
      entidad: 'Cita',
      entidadId: cita.id,
      detalles: { nuevoEstado, pacienteId: cita.pacienteId },
      ip
    });

    if (nuevoEstado === 'cancelada' && cita.paciente) {
      const madrid = getMadridParts(new Date(cita.fechaHoraInicio));
      const [y, m, d] = madrid.fechaStr.split('-');
      EmailService.enviarCancelacion(
        cita.paciente.email,
        cita.paciente.nombre,
        `${d}/${m}/${y}`,
        madrid.horaStr
      );
    }

    return cita;
  }

  // === BLOQUEOS DE AGENDA (VACACIONES / AUSENCIAS / FESTIVOS) ===

  static async crearBloqueoAgenda({ actorId, actorRol, fechaInicio, fechaFin, motivo, todoElDia = true, ip }) {
    const esSoloFechaInicio = /^\d{4}-\d{2}-\d{2}$/.test(fechaInicio);
    const esSoloFechaFin = /^\d{4}-\d{2}-\d{2}$/.test(fechaFin);

    const inicio = esSoloFechaInicio
      ? getMadridDayBounds(fechaInicio).startOfDayUtc
      : new Date(fechaInicio);

    // Fin inclusivo hasta las 23:59:59 exactas en horario de Madrid (truncado a segundos para MySQL DATETIME)
    const fin = esSoloFechaFin
      ? new Date(Math.floor(getMadridDayBounds(fechaFin).endOfDayUtc.getTime() / 1000) * 1000)
      : new Date(fechaFin);

    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime()) || fin <= inicio) {
      throw new AppError('El rango de fechas del bloqueo no es válido (fin debe ser igual o posterior al inicio).', 400);
    }

    const fisioterapeutaId = actorRol === 'admin' ? null : actorId;

    const bloqueo = await AgendaRepository.crearBloqueo({
      fisioterapeutaId,
      fechaInicio: inicio,
      fechaFin: fin,
      motivo: motivo.trim(),
      todoElDia: Boolean(todoElDia)
    });

    await AuditService.registrar({
      actorId,
      actorRol,
      accion: actorRol === 'admin' ? 'ADMIN_CREATE_CLINIC_HOLIDAY' : 'FISIO_CREATE_SCHEDULE_BLOCK',
      entidad: 'BloqueoAgenda',
      entidadId: bloqueo.id,
      detalles: { motivo: bloqueo.motivo, fechaInicio, fechaFin },
      ip
    });

    return bloqueo;
  }

  static async eliminarBloqueoAgenda({ actorId, actorRol, bloqueoId, ip }) {
    const bloqueo = await AgendaRepository.findBloqueoById(bloqueoId);
    if (!bloqueo) {
      throw new AppError('Bloqueo de agenda no encontrado.', 404);
    }

    if (actorRol === 'fisioterapeuta' && bloqueo.fisioterapeutaId !== actorId) {
      throw new AppError('No puedes eliminar un festivo global de la clínica ni ausencias de otro fisio.', 403);
    }
    if (actorRol === 'admin' && bloqueo.fisioterapeutaId !== null) {
      throw new AppError('Ese bloqueo pertenece a la agenda privada de un fisioterapeuta.', 403);
    }

    await bloqueo.destroy();

    await AuditService.registrar({
      actorId,
      actorRol,
      accion: 'DELETE_SCHEDULE_BLOCK',
      entidad: 'BloqueoAgenda',
      entidadId: Number(bloqueoId),
      ip
    });
  }

  // === NOTAS CLÍNICAS DE EVOLUCIÓN (FORMATO SOAP) ===

  static async guardarNotaSoapCita({
    fisioterapeutaId,
    citaId,
    subjetivo,
    objetivo,
    analisis,
    plan,
    marcarCompletada = false,
    ip
  }) {
    const cita = await AgendaRepository.findCitaCompletaById(citaId);
    if (!cita) {
      throw new AppError('Cita no encontrada.', 404);
    }
    if (cita.fisioterapeutaId !== fisioterapeutaId) {
      throw new AppError('No puedes redactar notas clínicas sobre citas de otro profesional.', 403);
    }

    const nota = await AgendaRepository.upsertNotaSoap({
      citaId: cita.id,
      pacienteId: cita.pacienteId,
      fisioterapeutaId,
      subjetivo,
      objetivo,
      analisis,
      plan
    });

    if (marcarCompletada && cita.estado !== 'completada') {
      cita.estado = 'completada';
      await cita.save();
    }

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_UPSERT_SOAP_NOTE',
      entidad: 'NotaClinica',
      entidadId: nota.id,
      detalles: { citaId: cita.id, pacienteId: cita.pacienteId, marcarCompletada },
      ip
    });

    return { nota, estadoCita: cita.estado };
  }

  static async obtenerHistorialSoapPaciente({ fisioterapeutaId, pacienteId, ip }) {
    const permitido = await FisioRepository.tieneVinculoActivo(fisioterapeutaId, pacienteId);
    if (!permitido) {
      throw new AppError('Acceso denegado: este paciente no pertenece a tu cartera clínica.', 403);
    }

    const notas = await AgendaRepository.listarNotasSoapDePaciente(pacienteId);

    await AuditService.registrar({
      actorId: fisioterapeutaId,
      actorRol: 'fisioterapeuta',
      accion: 'FISIO_VIEW_SOAP_HISTORY',
      entidad: 'NotaClinica',
      detalles: { pacienteId },
      ip
    });

    return notas;
  }
}

module.exports = AgendaUseCases;
