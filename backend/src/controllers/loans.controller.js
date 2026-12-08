const { Worker } = require('node:worker_threads');
const path = require('path');
const { getDB } = require('../config/db');
const { asyncHandler } = require('../middlewares/errorHandler');
const { registrarEventoAsync } = require('../utils/fileSyncLogger');

const listLoans = asyncHandler(async (req, res) => {
  const db = await getDB();
  const isStaff = ['admin', 'librarian'].includes(req.user.role);

  const sql = isStaff
    ? `SELECT l.*, b.title AS book_title, u.full_name AS user_name
       FROM loans l JOIN books b ON l.book_id = b.id JOIN users u ON l.user_id = u.id
       ORDER BY l.id DESC`
    : `SELECT l.*, b.title AS book_title, u.full_name AS user_name
       FROM loans l JOIN books b ON l.book_id = b.id JOIN users u ON l.user_id = u.id
       WHERE l.user_id = ? ORDER BY l.id DESC`;

  const data = isStaff ? await db.all(sql) : await db.all(sql, [req.user.id]);
  res.json({ data });
});

const createLoan = asyncHandler(async (req, res) => {
  const bookId = Number(req.body.book_id);
  if (!Number.isInteger(bookId) || bookId < 1) {
    return res.status(400).json({ message: 'book_id debe ser un entero positivo' });
  }

  const targetUserId = ['admin', 'librarian'].includes(req.user.role) && req.body.user_id
    ? Number(req.body.user_id)
    : req.user.id;
  if (!Number.isInteger(targetUserId) || targetUserId < 1) {
    return res.status(400).json({ message: 'user_id debe ser un entero positivo' });
  }
  const db = await getDB();
  const dueDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  const result = db.transaction((tx) => {
    const book = tx.get('SELECT id, available_copies FROM books WHERE id = ?', [bookId]);
    if (!book) throw Object.assign(new Error('Libro no encontrado'), { statusCode: 404 });
    const targetUser = tx.get("SELECT id FROM users WHERE id = ? AND status = 'active'", [targetUserId]);
    if (!targetUser) throw Object.assign(new Error('Usuario activo no encontrado'), { statusCode: 404 });
    const existingLoan = tx.get(
      "SELECT id FROM loans WHERE user_id = ? AND book_id = ? AND status = 'active'",
      [targetUserId, bookId]
    );
    if (existingLoan) throw Object.assign(new Error('Ya tienes un préstamo activo de este libro'), { statusCode: 409 });
    const stock = tx.run('UPDATE books SET available_copies = available_copies - 1 WHERE id = ? AND available_copies > 0', [bookId]);
    if (!stock.changes) throw Object.assign(new Error('No hay ejemplares disponibles; puedes reservarlo'), { statusCode: 409 });
    return tx.run(
      "INSERT INTO loans (user_id, book_id, status, due_date) VALUES (?, ?, 'active', ?)",
      [targetUserId, bookId, dueDate]
    );
  });

  await registrarEventoAsync('LOAN_CREATED', `Usuario ${targetUserId} - Libro ${bookId}`);
  res.status(201).json({ id: result.lastID, message: 'Préstamo registrado' });
});

const returnLoan = asyncHandler(async (req, res) => {
  const db = await getDB();
  const returned = db.transaction((tx) => {
    const loan = tx.get('SELECT * FROM loans WHERE id = ?', [req.params.id]);
    if (!loan || loan.status !== 'active') {
      throw Object.assign(new Error('Préstamo no encontrado o ya devuelto'), { statusCode: 404 });
    }
    if (!['admin', 'librarian'].includes(req.user.role) && Number(loan.user_id) !== Number(req.user.id)) {
      throw Object.assign(new Error('No puedes registrar la devolución de otro usuario'), { statusCode: 403 });
    }
    const changed = tx.run("UPDATE loans SET status = 'returned', returned_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active'", [req.params.id]);
    if (!changed.changes) throw Object.assign(new Error('El préstamo ya fue devuelto'), { statusCode: 409 });
    tx.run('UPDATE books SET available_copies = MIN(total_copies, available_copies + 1) WHERE id = ?', [loan.book_id]);
    const nextRes = tx.get(
      "SELECT id FROM reservations WHERE book_id = ? AND status = 'active' ORDER BY id ASC LIMIT 1",
      [loan.book_id]
    );
    if (nextRes) tx.run("UPDATE reservations SET status = 'fulfilled' WHERE id = ?", [nextRes.id]);
    return loan;
  });

  await registrarEventoAsync('LOAN_RETURNED', `Préstamo ${req.params.id} - Libro ${returned.book_id}`);
  res.json({ message: 'Devolución registrada' });
});

const createReservation = asyncHandler(async (req, res) => {
  const bookId = Number(req.body.book_id);
  if (!Number.isInteger(bookId) || bookId < 1) {
    return res.status(400).json({ message: 'book_id debe ser un entero positivo' });
  }

  const db = await getDB();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const result = db.transaction((tx) => {
    const book = tx.get('SELECT id FROM books WHERE id = ?', [bookId]);
    if (!book) throw Object.assign(new Error('Libro no encontrado'), { statusCode: 404 });
    const existingRes = tx.get(
      "SELECT id FROM reservations WHERE user_id = ? AND book_id = ? AND status = 'active'",
      [req.user.id, bookId]
    );
    if (existingRes) throw Object.assign(new Error('Ya tienes una reserva activa para este libro'), { statusCode: 409 });
    return tx.run(
      'INSERT INTO reservations (user_id, book_id, expires_at) VALUES (?, ?, ?)',
      [req.user.id, bookId, expiresAt]
    );
  });
  res.status(201).json({ id: result.lastID, message: 'Reserva registrada' });
});

const listReservations = asyncHandler(async (req, res) => {
  const db = await getDB();
  const isStaff = ['admin', 'librarian'].includes(req.user.role);
  const sql = `SELECT r.*, b.title AS book_title, u.full_name AS user_name
    FROM reservations r JOIN books b ON r.book_id = b.id JOIN users u ON r.user_id = u.id
    ${isStaff ? '' : 'WHERE r.user_id = ?'} ORDER BY r.id DESC`;
  const data = isStaff ? await db.all(sql) : await db.all(sql, [req.user.id]);
  res.json({ data });
});

const cancelReservation = asyncHandler(async (req, res) => {
  const db = await getDB();
  const reservation = await db.get('SELECT * FROM reservations WHERE id = ?', [req.params.id]);
  if (!reservation) return res.status(404).json({ message: 'Reserva no encontrada' });
  if (!['admin', 'librarian'].includes(req.user.role) && Number(reservation.user_id) !== Number(req.user.id)) {
    return res.status(403).json({ message: 'No puedes cancelar la reserva de otro usuario' });
  }
  if (reservation.status !== 'active') return res.status(409).json({ message: 'La reserva ya no está activa' });
  await db.run("UPDATE reservations SET status = 'cancelled' WHERE id = ?", [req.params.id]);
  res.json({ message: 'Reserva cancelada' });
});

const getDashboard = asyncHandler(async (req, res) => {
  const db = await getDB();
  const [books, users, loans, recent] = await Promise.all([
    db.all('SELECT total_copies, available_copies FROM books'),
    db.all("SELECT id FROM users WHERE status = 'active'"),
    db.all('SELECT status, due_date FROM loans'),
    db.all(`SELECT l.created_at, l.status, u.full_name, b.title
            FROM loans l JOIN users u ON l.user_id = u.id JOIN books b ON l.book_id = b.id
            ORDER BY l.id DESC LIMIT 8`)
  ]);

  const metrics = await new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, '../utils/reportWorker.js'), {
      workerData: { books, usersCount: users.length, loans }
    });
    worker.once('message', (message) => { worker.terminate(); resolve(message); });
    worker.once('error', (error) => { worker.terminate(); reject(error); });
    worker.once('exit', (code) => { if (code !== 0) reject(new Error(`Worker finalizó con código ${code}`)); });
  });

  res.json({ data: { ...metrics, recent } });
});

module.exports = { listLoans, createLoan, returnLoan, createReservation, listReservations, cancelReservation, getDashboard };