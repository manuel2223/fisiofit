const env = require('./4_infrastructure/database/env');
const sequelize = require('./4_infrastructure/database/db');
const { runMigrations } = require('./4_infrastructure/database/migrate');
const app = require('./app');

async function startServer() {
  try {
    await runMigrations();
    await sequelize.authenticate();
    console.log('✅ Base de datos conectada y migraciones al día.');

    app.listen(env.PORT, () => {
      console.log(`🚀 Servidor FisioFit corriendo en http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error);
    process.exit(1);
  }
}

startServer();
