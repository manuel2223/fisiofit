const sequelize = require('../4_infrastructure/database/db');
const { runMigrations } = require('../4_infrastructure/database/migrate');
const { Usuario } = require('../3_domain/models');
const AuditService = require('../4_infrastructure/services/AuditService');

async function bootstrapAdmin() {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || 'admin@fisiofit.com').toLowerCase().trim();
  const password = process.argv[3] || process.env.ADMIN_PASSWORD || 'AdminFisioFit2026!';
  const nombre = process.argv[4] || process.env.ADMIN_NAME || 'Dirección Clínica FisioFit';

  try {
    await runMigrations();

    const existente = await Usuario.findOne({ where: { email } });
    if (existente) {
      existente.rol = 'admin';
      existente.activo = true;
      existente.nombre = nombre;
      if (process.argv[3] || process.env.ADMIN_PASSWORD) {
        existente.password = password;
      }
      await existente.save();
      console.log(`✅ Cuenta de Administrador actualizada: ${email}`);
    } else {
      const nuevoAdmin = await Usuario.create({
        nombre,
        email,
        password,
        rol: 'admin',
        activo: true
      });

      await AuditService.registrar({
        actorId: nuevoAdmin.id,
        actorRol: 'admin',
        accion: 'BOOTSTRAP_ADMIN',
        entidad: 'Usuario',
        entidadId: nuevoAdmin.id,
        detalles: { email }
      });

      console.log(`✅ Administrador creado con éxito:`);
      console.log(`   📧 Email: ${email}`);
      console.log(`   🔑 Contraseña inicial: ${password}`);
    }
  } catch (error) {
    console.error('❌ Error creando administrador:', error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

bootstrapAdmin();
