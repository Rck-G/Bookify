function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.statusCode || (err instanceof SyntaxError && err.status === 400 ? 400 : 500);
  if (status >= 500) console.error('[ERROR]', err);
  if (err.message?.includes('UNIQUE constraint failed')) {
    return res.status(409).json({ message: 'Ya existe un registro con ese valor único' });
  }
  if (err.message?.includes('FOREIGN KEY constraint failed')) {
    return res.status(409).json({ message: 'No se puede completar la operación porque existen registros relacionados' });
  }
  const message = status >= 500 && process.env.NODE_ENV === 'production'
    ? 'Error interno del servidor'
    : (err.message || 'Error interno del servidor');
  res.status(status).json({ message });
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { errorHandler, asyncHandler };
