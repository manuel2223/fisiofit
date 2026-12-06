const env = require('./env');

const base = {
  username: env.DB_USER,
  password: env.DB_PASSWORD,
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: 'mysql',
  timezone: '+00:00',
  logging: false
};

module.exports = {
  development: { ...base, database: process.env.DB_NAME || 'fisio_app_db' },
  test: { ...base, database: env.DB_NAME_TEST },
  production: { ...base, database: process.env.DB_NAME || 'fisio_app_db' }
};
