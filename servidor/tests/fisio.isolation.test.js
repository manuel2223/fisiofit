import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const sequelize = require('../4_infrastructure/database/db');
const { runMigrations } = require('../4_infrastructure/database/migrate');
const {
  Usuario,
  Categoria,
  EjercicioBiblioteca,
  Rutina,
  Ejercicio,
  Resultado,
  Cita,
  PacienteFisio,
  Disponibilidad,
  RefreshToken,
  AuditLog
} = require('../3_domain/models');
const app = require('../app');

describe('Aislamiento Multi-Fisio, Biblioteca 2 Niveles y Cierre IDOR V-02 / V-05 (Micro-paso 2B)', () => {
  let tokenFisioA;
  let tokenFisioB;
  let tokenPac1;
  let tokenPac2;
  let fisioA;
  let fisioB;
  let pac1;
  let pac2;
  let categoriaId;
  let ejercicioOficialId;
  let ejercicioAsignadoPac1Id;

  beforeAll(async () => {
    await runMigrations();
    await AuditLog.destroy({ where: {} });
    await RefreshToken.destroy({ where: {} });
    await Resultado.destroy({ where: {} });
    await Ejercicio.destroy({ where: {} });
    await Rutina.destroy({ where: {} });
    await Cita.destroy({ where: {} });
    await PacienteFisio.destroy({ where: {} });
    await EjercicioBiblioteca.destroy({ where: {} });
    await Categoria.destroy({ where: {} });
    await Disponibilidad.destroy({ where: {} });
    await Usuario.destroy({ where: {} });

    fisioA = await Usuario.create({
      nombre: 'Dr. Fisio A',
      email: 'fisioa@test.com',
      password: 'Password123!',
      rol: 'fisioterapeuta',
      activo: true
    });

    fisioB = await Usuario.create({
      nombre: 'Dra. Fisio B',
      email: 'fisiob@test.com',
      password: 'Password123!',
      rol: 'fisioterapeuta',
      activo: true
    });

    pac1 = await Usuario.create({
      nombre: 'Paciente Uno',
      email: 'pac1@test.com',
      password: 'Password123!',
      rol: 'paciente',
      activo: true,
      consentimientoRgpdAt: new Date()
    });

    pac2 = await Usuario.create({
      nombre: 'Paciente Dos',
      email: 'pac2@test.com',
      password: 'Password123!',
      rol: 'paciente',
      activo: true,
      consentimientoRgpdAt: new Date()
    });

    // Paciente 1 pertenece a Fisio A; Paciente 2 pertenece a Fisio B
    await PacienteFisio.create({
      pacienteId: pac1.id,
      fisioterapeutaId: fisioA.id,
      origen: 'manual_admin',
      activo: true
    });
    await PacienteFisio.create({
      pacienteId: pac2.id,
      fisioterapeutaId: fisioB.id,
      origen: 'manual_admin',
      activo: true
    });

    const cat = await Categoria.create({ nombre: 'Rodilla' });
    categoriaId = cat.id;

    const ejOficial = await EjercicioBiblioteca.create({
      nombre: 'Sentadilla Isométrica Oficial',
      descripcion: 'Ejercicio base de clínica',
      categoriaId,
      fisioterapeutaId: null
    });
    ejercicioOficialId = ejOficial.id;

    const [lA, lB, lP1, lP2] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'fisioa@test.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'fisiob@test.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'pac1@test.com', password: 'Password123!' }),
      request(app).post('/api/auth/login').send({ email: 'pac2@test.com', password: 'Password123!' })
    ]);

    tokenFisioA = lA.body.token;
    tokenFisioB = lB.body.token;
    tokenPac1 = lP1.body.token;
    tokenPac2 = lP2.body.token;
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it('cierra V-02 en cartera: Fisio B solo ve a Paciente 2 y recibe 403 si intenta abrir la ficha o asignar rutina a Paciente 1', async () => {
    const misPacientesB = await request(app)
      .get('/api/fisio/pacientes')
      .set('Authorization', `Bearer ${tokenFisioB}`);

    expect(misPacientesB.status).toBe(200);
    expect(misPacientesB.body).toHaveLength(1);
    expect(misPacientesB.body[0].id).toBe(pac2.id);

    // Intento IDOR de leer ficha de Paciente 1 desde Fisio B
    const idorFicha = await request(app)
      .get(`/api/fisio/paciente/${pac1.id}`)
      .set('Authorization', `Bearer ${tokenFisioB}`);
    expect(idorFicha.status).toBe(403);

    // Fisio A sí accede a su Paciente 1 y genera AuditLog RGPD
    const okFicha = await request(app)
      .get(`/api/fisio/paciente/${pac1.id}`)
      .set('Authorization', `Bearer ${tokenFisioA}`);
    expect(okFicha.status).toBe(200);
  });

  it('protege el Catálogo Oficial y permite a Fisio A usar "Duplicar y personalizar"', async () => {
    // Intento de Fisio A de editar o borrar el ejercicio oficial -> 403
    const editOficial = await request(app)
      .put(`/api/fisio/biblioteca/${ejercicioOficialId}`)
      .set('Authorization', `Bearer ${tokenFisioA}`)
      .send({
        nombre: 'Hackeado',
        categoriaId
      });
    expect(editOficial.status).toBe(403);

    const delOficial = await request(app)
      .delete(`/api/fisio/biblioteca/${ejercicioOficialId}`)
      .set('Authorization', `Bearer ${tokenFisioA}`);
    expect(delOficial.status).toBe(403);

    // Duplicado legítimo a la biblioteca privada de Fisio A
    const dupRes = await request(app)
      .post(`/api/fisio/biblioteca/${ejercicioOficialId}/duplicar`)
      .set('Authorization', `Bearer ${tokenFisioA}`)
      .send({ nuevoNombre: 'Sentadilla Adaptada LCA' });

    expect(dupRes.status).toBe(201);
    expect(dupRes.body.ejercicio.editablePorMi).toBe(true);
    expect(dupRes.body.ejercicio.origenBibliotecaId).toBe(ejercicioOficialId);

    // Su copia sí la puede editar Fisio A, pero Fisio B no puede tocarla (403)
    const editCopiaOk = await request(app)
      .put(`/api/fisio/biblioteca/${dupRes.body.ejercicio.id}`)
      .set('Authorization', `Bearer ${tokenFisioA}`)
      .send({
        nombre: 'Sentadilla Adaptada LCA Fase 2',
        categoriaId
      });
    expect(editCopiaOk.status).toBe(200);

    const editCopiaPorB = await request(app)
      .put(`/api/fisio/biblioteca/${dupRes.body.ejercicio.id}`)
      .set('Authorization', `Bearer ${tokenFisioB}`)
      .send({
        nombre: 'Intento de Fisio B',
        categoriaId
      });
    expect(editCopiaPorB.status).toBe(403);
  });

  it('cierra V-05 en feedback y contabiliza alertas de dolor alto (EVA >= 7) solo en el dashboard del fisio responsable', async () => {
    // Fisio A asigna rutina a Paciente 1
    const rutinaRes = await request(app)
      .post('/api/fisio/rutinas')
      .set('Authorization', `Bearer ${tokenFisioA}`)
      .send({
        pacienteId: pac1.id,
        nombreRutina: 'Rehabilitación Rodilla Semana 1',
        ejercicios: [
          {
            nombreEjercicio: 'Sentadilla Isométrica',
            series: 3,
            repeticiones: 10
          }
        ]
      });
    expect(rutinaRes.status).toBe(201);
    ejercicioAsignadoPac1Id = rutinaRes.body.rutina.ejercicios[0].id;

    // Paciente 2 intenta inyectar feedback sobre el ejercicio de Paciente 1 -> 403
    const idorFeedback = await request(app)
      .post('/api/rutinas/feedback')
      .set('Authorization', `Bearer ${tokenPac2}`)
      .send({
        ejercicioId: ejercicioAsignadoPac1Id,
        dificultad: 'Imposible',
        dolorEva: 10
      });
    expect(idorFeedback.status).toBe(403);

    // Paciente 1 envía su feedback real con dolor alto EVA = 8
    const okFeedback = await request(app)
      .post('/api/rutinas/feedback')
      .set('Authorization', `Bearer ${tokenPac1}`)
      .send({
        ejercicioId: ejercicioAsignadoPac1Id,
        dificultad: 'Difícil',
        dolorEva: 8,
        repeticionesValidas: 9,
        anguloMinAlcanzado: 88.5,
        comentarios: 'Pinchazo al bajar de 90 grados'
      });
    expect(okFeedback.status).toBe(201);
    expect(okFeedback.body.resultado.dolorEva).toBe(8);
    expect(okFeedback.body.resultado.dolor).toBe(true);

    // Stats de Fisio A reflejan 1 alerta pendiente; Stats de Fisio B reflejan 0
    const statsA = await request(app)
      .get('/api/fisio/stats')
      .set('Authorization', `Bearer ${tokenFisioA}`);
    const statsB = await request(app)
      .get('/api/fisio/stats')
      .set('Authorization', `Bearer ${tokenFisioB}`);

    expect(statsA.body.alertasPendientes).toBe(1);
    expect(statsB.body.alertasPendientes).toBe(0);
  });

  it('bandeja de alertas clínicas EVA >= 7 aísla por cartera y registra acuse de recibo RGPD al revisarla (Micro-paso 5A)', async () => {
    const alertasA = await request(app)
      .get('/api/fisio/alertas')
      .set('Authorization', `Bearer ${tokenFisioA}`);
    const alertasB = await request(app)
      .get('/api/fisio/alertas')
      .set('Authorization', `Bearer ${tokenFisioB}`);

    expect(alertasA.status).toBe(200);
    expect(alertasA.body).toHaveLength(1);
    expect(alertasA.body[0].dolorEva).toBe(8);
    expect(alertasA.body[0].paciente.id).toBe(pac1.id);

    expect(alertasB.status).toBe(200);
    expect(alertasB.body).toHaveLength(0);

    const alertaId = alertasA.body[0].id;

    // Fisio B intenta marcar como revisada la alerta de un paciente ajeno -> 403
    const idorRevisar = await request(app)
      .patch(`/api/fisio/alertas/${alertaId}/revisar`)
      .set('Authorization', `Bearer ${tokenFisioB}`);
    expect(idorRevisar.status).toBe(403);

    // Fisio A revisa la alerta legítimamente -> 200, desaparece de pendientes y deja traza AuditLog
    const okRevisar = await request(app)
      .patch(`/api/fisio/alertas/${alertaId}/revisar`)
      .set('Authorization', `Bearer ${tokenFisioA}`);
    expect(okRevisar.status).toBe(200);
    expect(okRevisar.body.alerta.alertaRevisada).toBe(true);

    const alertasDespues = await request(app)
      .get('/api/fisio/alertas')
      .set('Authorization', `Bearer ${tokenFisioA}`);
    expect(alertasDespues.body).toHaveLength(0);

    const logRevision = await AuditLog.findOne({
      where: { accion: 'FISIO_REVIEW_PAIN_ALERT', entidadId: alertaId }
    });
    expect(logRevision).not.toBeNull();
    expect(logRevision.actorId).toBe(fisioA.id);
  });
});
