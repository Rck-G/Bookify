const { getDB, verifyPassword, hashPassword } = require('../config/db');
const { signToken } = require('../middlewares/auth');
const { asyncHandler } = require('../middlewares/errorHandler');
const { registrarEventoAsync } = require('../utils/fileSyncLogger');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const db = await getDB();
  const record = await db.get('SELECT * FROM users WHERE email = ?', [String(email).trim().toLowerCase()]);
  if (!record || !verifyPassword(password, record.password_hash)) {
    return res.status(401).json({ message: 'Correo o contraseña incorrectos' });
  }
  if (record.status !== 'active') return res.status(403).json({ message: 'Usuario inactivo' });
  if (!record.password_hash.includes(':')) {
    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(password), record.id]);
  }
  const user = { id: record.id, full_name: record.full_name, email: record.email, phone: record.phone || '', role: record.role, status: record.status };

  const token = signToken({ id: user.id, role: user.role });
  await registrarEventoAsync('LOGIN', `Usuario ${user.email}`);
  res.json({ data: { token, user } });
});


const register = asyncHandler(async (req, res) => {
  const full_name = String(req.body.full_name || '').trim().replace(/\s+/g, ' ');
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = req.body.password;
  if (full_name.length < 3 || full_name.length > 120) return res.status(400).json({ message: 'El nombre debe tener entre 3 y 120 caracteres' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ message: 'Ingresa un correo electrónico válido' });
  if (phone.length > 30) return res.status(400).json({ message: 'El teléfono no puede superar los 30 caracteres' });
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return res.status(400).json({ message: 'La contraseña debe tener entre 8 y 128 caracteres' });
  const db = await getDB();
  const existing = await db.get('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) return res.status(409).json({ message: 'Ya existe una cuenta registrada con ese correo' });
  const result = await db.run(
    "INSERT INTO users (full_name, email, phone, password_hash, role, status) VALUES (?, ?, ?, ?, 'member', 'active')",
    [full_name, email, phone, hashPassword(password)]
  );
  const user = { id: result.lastID, full_name, email, phone, role: 'member', status: 'active' };
  const token = signToken({ id: user.id, role: user.role });
  await registrarEventoAsync('REGISTER', `Nuevo miembro ${email}`);
  res.status(201).json({ data: { token, user }, message: 'Cuenta de miembro creada correctamente' });
});

const updateMe = asyncHandler(async (req, res) => {
  const full_name = String(req.body.full_name ?? req.user.full_name).trim().replace(/\s+/g, ' ');
  const email = String(req.body.email ?? req.user.email).trim().toLowerCase();
  const phone = String(req.body.phone ?? req.user.phone ?? '').trim();
  if (full_name.length < 3 || full_name.length > 120) return res.status(400).json({ message: 'El nombre debe tener entre 3 y 120 caracteres' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ message: 'Ingresa un correo electrónico válido' });
  if (phone.length > 30) return res.status(400).json({ message: 'El teléfono no puede superar los 30 caracteres' });
  const db = await getDB();
  const duplicate = await db.get('SELECT id FROM users WHERE email = ? AND id <> ?', [email, req.user.id]);
  if (duplicate) return res.status(409).json({ message: 'Ese correo ya está asociado a otra cuenta' });
  if (req.body.password !== undefined && (typeof req.body.password !== 'string' || req.body.password.length < 8 || req.body.password.length > 128)) {
    return res.status(400).json({ message: 'La nueva contraseña debe tener entre 8 y 128 caracteres' });
  }
  if (req.body.password) {
    await db.run('UPDATE users SET full_name=?, email=?, phone=?, password_hash=? WHERE id=?', [full_name, email, phone, hashPassword(req.body.password), req.user.id]);
  } else {
    await db.run('UPDATE users SET full_name=?, email=?, phone=? WHERE id=?', [full_name, email, phone, req.user.id]);
  }
  const user = await db.get('SELECT id, full_name, email, phone, role, status FROM users WHERE id=?', [req.user.id]);
  res.json({ data: user, message: 'Perfil actualizado correctamente' });
});

const me = asyncHandler(async (req, res) => {
  res.json({ data: req.user });
});

module.exports = { login, register, me, updateMe };