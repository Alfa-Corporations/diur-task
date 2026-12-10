const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const initializeDatabase = require('./utils/initializeDatabase');
const handleError = require('./middlewares/error.middleware');
const apiRoutes = require('./routes');

const app = express();

const allowedOrigins = [
  'https://diur-task.web.app',
  'http://localhost:5173',
  process.env.HOST,
  ...(process.env.CORS_ORIGINS || '').split(','),
  ...(process.env.FRONTEND_ORIGINS || '').split(','),
]
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));
app.use(cors({ origin: allowedOrigins, credentials: true }));

app.get('/', (req, res) => {
  res.status(200).json({ docs: `${process.env.HOST}/api/v1/docs` });
});

app.use('/api/v1', apiRoutes);
app.use(handleError);

app.locals.ready = initializeDatabase()
  .then(() => console.log('Database connected and synchronized'))
  .catch((error) => {
    console.error('Database initialization failed:', error);
    throw error;
  });

module.exports = app;
