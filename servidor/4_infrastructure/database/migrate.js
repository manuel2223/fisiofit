const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const env = require('./env');
const sequelize = require('./db');

async function ensureDatabaseExists() {
  const rootSeq = new Sequelize('', env.DB_USER, env.DB_PASSWORD, {
    host: env.DB_HOST,
    port: env.DB_PORT,
    dialect: 'mysql',
    logging: false
  });
  await rootSeq.query(
    `CREATE DATABASE IF NOT EXISTS \`${env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
  );
  await rootSeq.close();
}

async function runMigrations() {
  await ensureDatabaseExists();
  const qi = sequelize.getQueryInterface();

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS \`SequelizeMeta\` (
      \`name\` VARCHAR(255) NOT NULL PRIMARY KEY
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  const [appliedRows] = await sequelize.query('SELECT `name` FROM `SequelizeMeta`;');
  const applied = new Set(appliedRows.map((r) => r.name));

  const migrationsDir = path.resolve(__dirname, 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.js'))
    .sort();

  for (const file of files) {
    if (!applied.has(file)) {
      const migration = require(path.join(migrationsDir, file));
      await migration.up(qi, Sequelize);
      await sequelize.query('INSERT INTO `SequelizeMeta` (`name`) VALUES (?);', {
        replacements: [file]
      });
      if (!env.IS_TEST) {
        console.log(`✅ Migración aplicada: ${file}`);
      }
    }
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('✅ Todas las migraciones están al día.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Error aplicando migraciones:', err);
      process.exit(1);
    });
}

module.exports = { runMigrations, ensureDatabaseExists };
