import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const sequelize = require('../4_infrastructure/database/db');
const { runMigrations } = require('../4_infrastructure/database/migrate');
const { Usuario, RefreshToken, AuditLog } = require('../3_domain/models');
const app = require('../app');

describe('Seguridad de Autenticación, RGPD y Rotación de Tokens (Micro-paso 1A)', () => {
  beforeAll(async () => {
    await runMigrations();
    await AuditLog.destroy({ where: {} });
    await RefreshToken.destroy({ where: {} });
    await Usuario.destroy({ where: {} });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it('bloquea intento de escalada de privilegios (V-01): rechaza inyectar rol="fisioterapeuta" en /registro', async () => {
    const res = await request(app).post('/api/auth/registro').send({
      nombre: 'Atacante Externo',
      email: 'atacante@test.com',
      password: 'PasswordSegura123',
      consentimientoRgpd: true,
      rol: 'fisioterapeuta'
    });

    expect(res.status).toBe(400);
    const enBd = await Usuario.findOne({ where: { email: 'atacante@test.com' } });
    expect(enBd).toBeNull();
  });

  it('exige consentimiento RGPD explícito (Art. 9) para registrar un paciente', async () => {
    const sinRgpd = await request(app).post('/api/auth/registro').send({
      nombre: 'Ana Paciente',
      email: 'ana@test.com',
      password: 'PasswordSegura123',
      consentimientoRgpd: false
    });
    expect(sinRgpd.status).toBe(400);

    const conRgpd = await request(app).post('/api/auth/registro').send({
      nombre: 'Ana Paciente',
      email: 'ana@test.com',
      password: 'PasswordSegura123',
      consentimientoRgpd: true
    });
    expect(conRgpd.status).toBe(201);
    expect(conRgpd.body.usuario.rol).toBe('paciente');
    expect(conRgpd.body.usuario.consentimientoRgpdAt).toBeTruthy();
  });

  it('emite Access Token + Cookie HttpOnly en login, rota el Refresh Token y bloquea reutilización', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'ana@test.com',
      password: 'PasswordSegura123'
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();
    const cookies1 = loginRes.headers['set-cookie'];
    expect(cookies1).toBeDefined();
    expect(cookies1[0]).toContain('fisiofit_refresh=');
    expect(cookies1[0]).toContain('HttpOnly');

    // Renovación legítima (rotación 1 -> 2)
    const refreshRes1 = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies1);

    expect(refreshRes1.status).toBe(200);
    expect(refreshRes1.body.token).toBeTruthy();
    const cookies2 = refreshRes1.headers['set-cookie'];
    expect(cookies2[0]).not.toEqual(cookies1[0]);

    // Si alguien intenta reutilizar la cookie antigua (cookies1), detecta robo y revoca TODAS las sesiones
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies1);
    expect(reuseRes.status).toBe(401);

    // Incluso la segunda cookie queda invalidada tras la alerta de seguridad
    const afterTheftRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies2);
    expect(afterTheftRes.status).toBe(401);
  });

  it('exige contraseña actual para cambiar email o clave en PUT /api/auth/me (V-08) y audita eventos', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'ana@test.com',
      password: 'PasswordSegura123'
    });
    const token = loginRes.body.token;

    // Intento de cambio de clave sin enviar currentPassword -> 400
    const sinClaveActual = await request(app)
      .put('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ password: 'NuevaPassword456' });
    expect(sinClaveActual.status).toBe(400);

    // Cambio válido con currentPassword -> 200
    const conClaveActual = await request(app)
      .put('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'PasswordSegura123',
        password: 'NuevaPassword456'
      });
    expect(conClaveActual.status).toBe(200);

    const logs = await AuditLog.count();
    expect(logs).toBeGreaterThanOrEqual(4);
  });
});
