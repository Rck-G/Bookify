const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function requireFields(fields) {
  return (req, res, next) => {
    const missing = fields.filter((field) => req.body[field] === undefined || req.body[field] === null || String(req.body[field]).trim() === '');
    if (missing.length) return res.status(400).json({ message: `Faltan campos obligatorios: ${missing.join(', ')}` });
    next();
  };
}

function validateId(req, res, next) {
  if (!/^\d+$/.test(String(req.params.id)) || Number(req.params.id) < 1) {
    return res.status(400).json({ message: 'El identificador debe ser un entero positivo' });
  }
  next();
}

function validateBook(req, res, next) {
  const fields = ['title', 'author', 'isbn', 'category', 'description'];
  for (const field of fields) {
    if (req.body[field] !== undefined && (typeof req.body[field] !== 'string' || req.body[field].trim().length > (field === 'description' ? 2000 : 180))) {
      return res.status(400).json({ message: `El campo ${field} debe ser texto válido y no superar su longitud permitida` });
    }
  }
  if (req.body.total_copies !== undefined && (!Number.isInteger(Number(req.body.total_copies)) || Number(req.body.total_copies) < 1 || Number(req.body.total_copies) > 100000)) {
    return res.status(400).json({ message: 'total_copies debe ser un entero entre 1 y 100000' });
  }
  if (req.body.available_copies !== undefined && (!Number.isInteger(Number(req.body.available_copies)) || Number(req.body.available_copies) < 0)) {
    return res.status(400).json({ message: 'available_copies debe ser un entero igual o mayor que cero' });
  }
  next();
}

function validateUser(req, res, next) {
  if (req.body.full_name !== undefined && (typeof req.body.full_name !== 'string' || req.body.full_name.trim().length < 3 || req.body.full_name.trim().length > 120)) {
    return res.status(400).json({ message: 'El nombre debe tener entre 3 y 120 caracteres' });
  }
  if (req.body.email !== undefined && (typeof req.body.email !== 'string' || !EMAIL_RE.test(req.body.email.trim()))) {
    return res.status(400).json({ message: 'El correo electrónico no es válido' });
  }
  if (req.body.password !== undefined && (typeof req.body.password !== 'string' || req.body.password.length < 8 || req.body.password.length > 128)) {
    return res.status(400).json({ message: 'La contraseña debe tener entre 8 y 128 caracteres' });
  }
  if (req.body.phone !== undefined && (typeof req.body.phone !== 'string' || req.body.phone.trim().length > 30)) {
    return res.status(400).json({ message: 'El teléfono no puede superar los 30 caracteres' });
  }
  if (req.body.role !== undefined && !['admin', 'librarian', 'member'].includes(req.body.role)) {
    return res.status(400).json({ message: 'Rol no válido' });
  }
  if (req.body.status !== undefined && !['active', 'inactive'].includes(req.body.status)) {
    return res.status(400).json({ message: 'Estado no válido' });
  }
  next();
}

module.exports = { requireFields, validateId, validateBook, validateUser };
