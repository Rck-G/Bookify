const { getDB, hashPassword } = require('../config/db');
const { asyncHandler } = require('../middlewares/errorHandler');

const listUsers = asyncHandler(async (req, res) => {
  const db = await getDB();
  const data = await db.all('SELECT id, full_name, email, phone, role, status, created_at FROM users ORDER BY id DESC');
  res.json({ data });
});

const createUser = asyncHandler(async (req, res) => {
  const { full_name, email, password, role = 'member' } = req.body;
  const phone = String(req.body.phone || '').trim();
  if (phone.length > 30) return res.status(400).json({ message: 'El teléfono no puede superar los 30 caracteres' });
  if (!['admin', 'librarian', 'member'].includes(role)) return res.status(400).json({ message: 'Rol no válido' });
  if (role === 'admin' && req.user.role !== 'admin') return res.status(403).json({ message: 'Solo un administrador puede crear administradores' });
  if (String(password).length < 8) return res.status(400).json({ message: 'La contraseña debe tener al menos 8 caracteres' });
  const db = await getDB();
  const result = await db.run(
    'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [full_name.trim(), email.trim().toLowerCase(), phone, hashPassword(password), role]
  );
  res.status(201).json({ id: result.lastID, message: 'Usuario creado' });
});

const updateUser = asyncHandler(async (req, res) => {
  const db = await getDB();
  const user = await db.get('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });

  const full_name = req.body.full_name ?? user.full_name;
  const role = req.body.role ?? user.role;
  const phone = req.body.phone !== undefined ? String(req.body.phone).trim() : (user.phone || '');
  if (phone.length > 30) return res.status(400).json({ message: 'El teléfono no puede superar los 30 caracteres' });
  const email = req.body.email !== undefined ? String(req.body.email).trim().toLowerCase() : user.email;
  const status = req.body.status ?? user.status;
  if (!['admin', 'librarian', 'member'].includes(role)) return res.status(400).json({ message: 'Rol no válido' });
  if (role === 'admin' && req.user.role !== 'admin') return res.status(403).json({ message: 'Solo un administrador puede asignar el rol administrador' });
  if (!['active', 'inactive'].includes(status)) return res.status(400).json({ message: 'Estado no válido' });
  if (req.body.password !== undefined && String(req.body.password).length < 8) return res.status(400).json({ message: 'La contraseña debe tener al menos 8 caracteres' });
  if (Number(req.params.id) === Number(req.user.id) && status === 'inactive') return res.status(400).json({ message: 'No puedes desactivar tu propia cuenta' });
  if (user.role === 'admin' && user.status === 'active' && (status === 'inactive' || role !== 'admin')) {
    const activeAdmins = await db.get("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'");
    if (activeAdmins.total <= 1) return res.status(409).json({ message: 'No se puede desactivar o degradar al último administrador activo' });
  }
  if (req.body.password !== undefined) {
    await db.run('UPDATE users SET full_name=?, email=?, phone=?, role=?, status=?, password_hash=? WHERE id=?', [full_name, email, phone, role, status, hashPassword(req.body.password), req.params.id]);
  } else {
    await db.run('UPDATE users SET full_name=?, email=?, phone=?, role=?, status=? WHERE id=?', [full_name, email, phone, role, status, req.params.id]);
  }
  res.json({ message: 'Usuario actualizado' });
});

const deleteUser = asyncHandler(async (req, res) => {
  const db = await getDB();
  if (Number(req.params.id) === Number(req.user.id)) return res.status(400).json({ message: 'No puedes desactivar tu propia cuenta' });
  const target = await db.get('SELECT role, status FROM users WHERE id = ?', [req.params.id]);
  if (!target) return res.status(404).json({ message: 'Usuario no encontrado' });
  if (target.role === 'admin' && target.status === 'active') {
    const activeAdmins = await db.get("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'");
    if (activeAdmins.total <= 1) return res.status(409).json({ message: 'No se puede desactivar al último administrador activo' });
  }
  const result = await db.run("UPDATE users SET status = 'inactive' WHERE id = ?", [req.params.id]);
  if (!result.changes) return res.status(404).json({ message: 'Usuario no encontrado' });
  res.json({ message: 'Usuario desactivado' });
});

module.exports = { listUsers, createUser, updateUser, deleteUser };