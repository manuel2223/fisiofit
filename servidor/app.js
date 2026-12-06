const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const env = require('./4_infrastructure/database/env');
require('./3_domain/models');

const app = express();

const allowedOrigins = new Set([
  env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:8080'
]);

app.use(
  helmet({
    crossOriginResourcePolicy: false
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origen no permitido por CORS'));
    },
    credentials: true
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '250kb' }));

app.get('/', (req, res) => {
  res.send('API de FisioFit funcionando correctamente.');
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', env: env.NODE_ENV });
});

app.use('/api/auth', require('./1_presentation/routes/auth'));
app.use('/api/admin', require('./1_presentation/routes/admin'));
app.use('/api/citas', require('./1_presentation/routes/citas'));
app.use('/api/fisio', require('./1_presentation/routes/fisio'));
app.use('/api/rutinas', require('./1_presentation/routes/rutinas'));

module.exports = app;
