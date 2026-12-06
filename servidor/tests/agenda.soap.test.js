import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const sequelize = require('../4_infrastructure/database/db');
const { runMigrations } = require('../4_infrastructure/database/migrate');
const {
  Usuario,
  Cita,
  Disponibilidad,
  BloqueoAgenda,
  NotaClinica,
  PacienteFisio,
  RefreshToken,
  AuditLog
} = require('../3_domain/models');
const app = require('../app');

function getNextMondayDateStr() {
  const d = new Date();
  const daysUntilMonday = ((8 - d.getUTCDay()) % 7) || 7;
  d.setUTCDate(d.getUTCDate() + daysUntilMonday);
  return d.toISOString().slice(0, 10);
}

describe('Agenda Avanzada, Anti-Solapamiento V-07, Vacaciones y Notas SOAP (Micro-paso 3A)', () => {
  let tokenFisio;
  let tokenFisioOtro;
  let tokenPac1;
  let tokenPac2;
  let fisio;
  let pac1;
  let fechaLunesFuturo;
  let citaCreadaId;

  beforeAll(async () => {
    await runMigrations();
    await AuditLog.destroy({ where: {} });
    await RefreshToken.destroy({ where: {} });
    await NotaClinica.destroy({ where: {} });
    await Cita.destroy({ where: {} });
    await BloqueoAgenda.destroy({ where: {} });
    await PacienteFisio.destroy({ where: {} });
    await Disponibilidad.destroy({ where: {} });
    await Usuario.destroy({ where: {} });

    fisio = await Usuario.create({
      nombre: 'Dr. Álvaro Ruiz',
      email: 'alvaro@clinica.com',
      password: 'Password123!',
      rol: 'fisioterapeuta',
      activo: true
    });

    const fisioOtro = await Usuario.create({
      nombre: 'Dra. Marta Soto',
      email: 'marta@clinica.com',
      password: 'Password123!',
      rol: 'fisioterapeuta',
      activo: true
    });

    // Habilitamos Lunes (diaSemana = 1) de 09:00 a 14:00 sin descanso y Sábado (6) de 10:00 a 12:00
    await Disponibilidad.bulkCreate([
      {
        diaSemana: 1,
        horaInicio: '09:00',
        horaFin: '14:00',
        tieneDescanso: true,
        horaInicioDescanso: '11:00',
        horaFinDescanso: '11:30',
        activo: true,
        fisioterapeutaId: fisio.id
      },
      {
        diaSemana: 6,
        horaInicio: '10:00',
        horaFin: '12:00',
        tieneDescanso: false,
        activo: true,
        fisioterapeutaId: fisio.id
      }
    ]);

    pac1 = await Usuario.create({
      nombre: 'Lucía Paciente',
      email: 'lucia@test.com',
      password: 'Password123!',
      rol: 'paciente',
      activo: true,
      consentimientoRgpdAt: new Date()
    });

    await Usuario.create({
      nombre: 'Pedro Paciente',
      email: 'pedro@test.com',
      password: 'Password123!',
      rol: 'paciente',
      activo: true,
      consentimientoRgpdAt: new Date()
    });

    const [lF, lFO, lP1, lP2] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'alvaro@clinica.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'marta@clinica.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'lucia@test.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'pedro@test.com', password: 'Password123!' })
    ]);

    tokenFisio = lF.body.token;
    tokenFisioOtro = lFO.body.token;
    tokenPac1 = lP1.body.token;
    tokenPac2 = lP2.body.token;

    fechaLunesFuturo = getNextMondayDateStr();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it('expone días activos reales (incluyendo sábado si el fisio abre) y bloquea reservas pasadas o en descanso (V-07)', async () => {
    const resumen = await request(app)
      .get(`/api/citas/resumen-agenda/${fisio.id}`)
      .set('Authorization', `Bearer ${tokenPac1}`);
    expect(resumen.status).toBe(200);
    expect(resumen.body.diasActivos).toEqual([1, 6]);

    // Intento en fecha pasada -> 400
    const pasada = await request(app)
      .post('/api/citas/reservar')
      .set('Authorization', `Bearer ${tokenPac1}`)
      .send({
        fisioId: fisio.id,
        fecha: '2020-05-04',
        hora: '10:00',
        tipo: 'Rehabilitación'
      });
    expect(pasada.status).toBe(400);

    // Intento justo en el descanso 11:00 -> 400
    const enDescanso = await request(app)
      .post('/api/citas/reservar')
      .set('Authorization', `Bearer ${tokenPac1}`)
      .send({
        fisioId: fisio.id,
        fecha: fechaLunesFuturo,
        hora: '11:00',
        tipo: 'Rehabilitación'
      });
    expect(enDescanso.status).toBe(400);
  });

  it('impide doble reserva en el mismo hueco (409 Conflict) y libera el hueco con cancelación lógica sin borrar la fila', async () => {
    const okRes = await request(app)
      .post('/api/citas/reservar')
      .set('Authorization', `Bearer ${tokenPac1}`)
      .send({
        fisioId: fisio.id,
        fecha: fechaLunesFuturo,
        hora: '10:00',
        tipo: 'Valoración Inicial',
        motivo: 'Esguince grado II tobillo derecho'
      });
    expect(okRes.status).toBe(201);
    citaCreadaId = okRes.body.cita.id;

    // Segundo paciente intenta reservar la misma hora 10:00 -> 409 Conflict
    const duplicada = await request(app)
      .post('/api/citas/reservar')
      .set('Authorization', `Bearer ${tokenPac2}`)
      .send({
        fisioId: fisio.id,
        fecha: fechaLunesFuturo,
        hora: '10:00',
        tipo: 'Masaje Deportivo'
      });
    expect(duplicada.status).toBe(409);

    // Paciente 1 cancela -> cambia estado a 'cancelada' pero NO destruye el registro en BD
    const cancelRes = await request(app)
      .delete(`/api/citas/${citaCreadaId}`)
      .set('Authorization', `Bearer ${tokenPac1}`);
    expect(cancelRes.status).toBe(200);

    const filaConservada = await Cita.findByPk(citaCreadaId);
    expect(filaConservada).not.toBeNull();
    expect(filaConservada.estado).toBe('cancelada');

    // Ahora el hueco 10:00 vuelve a estar libre y Paciente 1 reserva 10:30 para la prueba SOAP
    const nuevaRes = await request(app)
      .post('/api/citas/reservar')
      .set('Authorization', `Bearer ${tokenPac1}`)
      .send({
        fisioId: fisio.id,
        fecha: fechaLunesFuturo,
        hora: '10:30',
        tipo: 'Rehabilitación'
      });
    expect(nuevaRes.status).toBe(201);
    citaCreadaId = nuevaRes.body.cita.id;
  });

  it('respeta bloqueos de vacaciones/ausencias del fisioterapeuta al calcular disponibilidad y al reservar', async () => {
    // Creamos bloqueo para el siguiente lunes + 7 días
    const [y, m, d] = fechaLunesFuturo.split('-').map(Number);
    const lunesVacaciones = new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);

    const bRes = await request(app)
      .post('/api/fisio/bloqueos')
      .set('Authorization', `Bearer ${tokenFisio}`)
      .send({
        fechaInicio: lunesVacaciones,
        fechaFin: lunesVacaciones,
        motivo: 'Congreso Nacional de Fisioterapia',
        todoElDia: true
      });
    expect(bRes.status).toBe(201);

    const dispRes = await request(app)
      .get(`/api/citas/disponibilidad/${lunesVacaciones}?fisioId=${fisio.id}`)
      .set('Authorization', `Bearer ${tokenPac1}`);
    expect(dispRes.body.slots).toEqual([]);
    expect(dispRes.body.motivoNoDisponible).toContain('Congreso Nacional');

    // También comprobamos un rango de varios días (Lunes +14 a Sábado +19 inclusive) verificando que el último día (Sábado +19) queda bloqueado
    const lunesRango = new Date(Date.UTC(y, m - 1, d + 14)).toISOString().slice(0, 10);
    const sabadoFinRango = new Date(Date.UTC(y, m - 1, d + 19)).toISOString().slice(0, 10);

    const bRangoRes = await request(app)
      .post('/api/fisio/bloqueos')
      .set('Authorization', `Bearer ${tokenFisio}`)
      .send({
        fechaInicio: lunesRango,
        fechaFin: sabadoFinRango,
        motivo: 'Vacaciones de Invierno',
        todoElDia: true
      });
    expect(bRangoRes.status).toBe(201);

    const dispUltimoDia = await request(app)
      .get(`/api/citas/disponibilidad/${sabadoFinRango}?fisioId=${fisio.id}`)
      .set('Authorization', `Bearer ${tokenPac1}`);
    expect(dispUltimoDia.body.slots).toEqual([]);
    expect(dispUltimoDia.body.motivoNoDisponible).toContain('Vacaciones de Invierno');

    const intentoReservaVacaciones = await request(app)
      .post('/api/citas/reservar')
      .set('Authorization', `Bearer ${tokenPac1}`)
      .send({
        fisioId: fisio.id,
        fecha: lunesVacaciones,
        hora: '09:30',
        tipo: 'Masaje Relajante'
      });
    expect(intentoReservaVacaciones.status).toBe(400);
  });

  it('guarda Nota Clínica SOAP marcando la cita como completada y protege su privacidad frente a otros fisios', async () => {
    const soapRes = await request(app)
      .put(`/api/fisio/citas/${citaCreadaId}/nota-soap`)
      .set('Authorization', `Bearer ${tokenFisio}`)
      .send({
        subjetivo: 'Refiere mejoría del edema, dolor leve al apoyar.',
        objetivo: 'Balance articular dorsiflexión +10 grados.',
        analisis: 'Evolución favorable fase subaguda.',
        plan: 'Progresión propiocepción monopodal + rutina IA.',
        marcarCompletada: true
      });

    expect(soapRes.status).toBe(200);
    expect(soapRes.body.estadoCita).toBe('completada');

    // Otro fisio sin vínculo NO puede leer el historial SOAP del paciente (403)
    const leakSoap = await request(app)
      .get(`/api/fisio/paciente/${pac1.id}/notas-soap`)
      .set('Authorization', `Bearer ${tokenFisioOtro}`);
    expect(leakSoap.status).toBe(403);

    // Su fisioterapeuta legítimo sí obtiene la historia clínica SOAP
    const okSoap = await request(app)
      .get(`/api/fisio/paciente/${pac1.id}/notas-soap`)
      .set('Authorization', `Bearer ${tokenFisio}`);
    expect(okSoap.status).toBe(200);
    expect(okSoap.body).toHaveLength(1);
    expect(okSoap.body[0].plan).toContain('propiocepción');
  });
});
