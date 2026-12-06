const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_TEST = NODE_ENV === 'test';

const JWT_SECRET = process.env.JWT_SECRET || (IS_TEST ? 'test_access_secret_fisiofit_32_chars_min' : null);
const JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ||
  (IS_TEST ? 'test_refresh_secret_fisiofit_32_chars_min' : (JWT_SECRET ? `${JWT_SECRET}_refresh` : null));

if (!JWT_SECRET) {
  throw new Error('CRÍTICO: La variable de entorno JWT_SECRET es obligatoria. Configúrala en servidor/.env');
}

module.exports = {
  NODE_ENV,
  IS_TEST,
  PORT: Number(process.env.PORT || 5000),
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_NAME: IS_TEST ? (process.env.DB_NAME_TEST || 'fisio_app_test') : (process.env.DB_NAME || 'fisio_app_db'),
  DB_NAME_TEST: process.env.DB_NAME_TEST || 'fisio_app_test',
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD || '',
  JWT_SECRET,
  JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES: process.env.JWT_ACCESS_EXPIRES || '15m',
  JWT_REFRESH_DAYS: Number(process.env.JWT_REFRESH_DAYS || 7),
  EMAIL_USER: process.env.EMAIL_USER || '',
  EMAIL_PASS: process.env.EMAIL_PASS || ''
};
