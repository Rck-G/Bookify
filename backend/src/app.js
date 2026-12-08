const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDB } = require('./config/db');
const { inicializarAuditoriaSync } = require('./utils/fileSyncLogger');
const { attachUser } = require('./middlewares/auth');
const { errorHandler } = require('./middlewares/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

inicializarAuditoriaSync();

// Cabeceras defensivas básicas para reducir exposición del navegador.
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
app.use(express.json({ limit: '1mb' }));
app.use(attachUser);
app.use(express.static(path.join(__dirname, '../../frontend')));

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/books', require('./routes/books.routes'));
app.use('/api/users', require('./routes/users.routes'));
app.use('/api', require('./routes/loans.routes'));

app.use('/api/health', (req, res) => res.json({ status: 'ok', service: 'Bookify API', timestamp: new Date().toISOString() }));
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ message: 'Ruta API no encontrada' });
  next();
});
app.use(errorHandler);

if (require.main === module) {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.includes('change-this'))) {
    throw new Error('Configura JWT_SECRET con al menos 32 caracteres aleatorios antes de iniciar en producción');
  }
  getDB();
  app.listen(PORT, () => console.log(`Servidor corriendo en http://localhost:${PORT}`));
}

module.exports = app;