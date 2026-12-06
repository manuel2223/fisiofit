import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const sequelize = require('../4_infrastructure/database/db');
const { runMigrations } = require('../4_infrastructure/database/migrate');
const {
  Usuario,
  Disponibilidad,
  PacienteFisio,
  RefreshToken,
  AuditLog
} = require('../3_domain/models');
const app = require('../app');

describe('Gobierno Clínico y Seguridad del Rol Administrador (Micro-paso 2A)', () => {
  let adminToken;
  let pacienteToken;
  let pacienteId;

  beforeAll(async () => {
    await runMigrations();
    await AuditLog.destroy({ where: {} });
    await RefreshToken.destroy({ where: {} });
    await PacienteFisio.destroy({ where: {} });
    await Disponibilidad.destroy({ where: {} });
    await Usuario.destroy({ where: {} });

    await Usuario.create({
      nombre: 'Admin Jefe',
      email: 'admin@clinica.com',
      password: 'AdminPassword123!',
      rol: 'admin',
      activo: true
    });

    const regPac = await request(app).post('/api/auth/registro').send({
      nombre: 'Carlos Paciente',
      email: 'carlos@paciente.com',
      password: 'PacientePassword123',
      consentimientoRgpd: true
    });
    pacienteId = regPac.body.usuario.id;

    const loginAdmin = await request(app).post('/api/auth/login').send({
      email: 'admin@clinica.com',
      password: 'AdminPassword123!'
    });
    adminToken = loginAdmin.body.token;

    const loginPac = await request(app).post('/api/auth/login').send({
      email: 'carlos@paciente.com',
      password: 'PacientePassword123'
    });
    pacienteToken = loginPac.body.token;
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it('impide a un paciente acceder al panel de administración (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${pacienteToken}`);
    expect(res.status).toBe(403);
  });

  it('da de alta un fisioterapeuta con nº de colegiado y le genera su horario semanal inicial', async () => {
    const res = await request(app)
      .post('/api/admin/fisioterapeutas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: 'Dra. Laura Gómez',
        email: 'laura@clinica.com',
        password: 'FisioPassword123!',
        numColegiado: 'COL-AND-4821',
        especialidad: 'Fisioterapia Deportiva'
      });

    expect(res.status).toBe(201);
    expect(res.body.fisioterapeuta.rol).toBe('fisioterapeuta');
    expect(res.body.fisioterapeuta.numColegiado).toBe('COL-AND-4821');

    const diasCreados = await Disponibilidad.count({
      where: { fisioterapeutaId: res.body.fisioterapeuta.id }
    });
    expect(diasCreados).toBe(7);
  });

  it('asigna un paciente a la cartera del fisioterapeuta y revoca el acceso al instante si el Admin da de baja al fisio', async () => {
    const fisio = await Usuario.findOne({ where: { email: 'laura@clinica.com' } });

    const asigRes = await request(app)
      .post('/api/admin/asignaciones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        pacienteId,
        fisioterapeutaId: fisio.id,
        reemplazarAnteriores: true
      });
    expect(asigRes.status).toBe(201);

    // El fisio inicia sesión
    const loginFisio = await request(app).post('/api/auth/login').send({
      email: 'laura@clinica.com',
      password: 'FisioPassword123!'
    });
    expect(loginFisio.status).toBe(200);
    const fisioToken = loginFisio.body.token;

    // El Admin desactiva al fisioterapeuta
    const bajaRes = await request(app)
      .patch(`/api/admin/usuarios/${fisio.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ activo: false });
    expect(bajaRes.status).toBe(200);

    // Aunque su JWT aún no había expirado por tiempo, authMiddleware lo bloquea al instante (401)
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${fisioToken}`);
    expect(meRes.status).toBe(401);
  });

  it('expone el registro de auditoría RGPD filtrable solo para el Administrador', async () => {
    const logsRes = await request(app)
      .get('/api/admin/audit-logs?accion=ADMIN_')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(logsRes.status).toBe(200);
    expect(logsRes.body.total).toBeGreaterThanOrEqual(3);
  });
});
