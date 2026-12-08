const BookModel = require('../models/BookModel');
const { getDB } = require('../config/db');
const { asyncHandler } = require('../middlewares/errorHandler');
const { registrarEventoAsync } = require('../utils/fileSyncLogger');

const listBooks = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 12));

  const result = await BookModel.buscarPaginado({
    page,
    limit,
    q: req.query.q || '',
    category: req.query.category || '',
    available: req.query.available === 'true'
  });

  res.json(result);
});

const listCategories = asyncHandler(async (req, res) => {
  const categories = await BookModel.obtenerCategorias();
  res.json({ data: categories });
});

const getBook = asyncHandler(async (req, res) => {
  const book = await BookModel.obtenerPorId(req.params.id);
  if (!book) return res.status(404).json({ message: 'Libro no encontrado' });
  res.json({ data: book });
});

const createBook = asyncHandler(async (req, res) => {
  const { title, author, isbn, category, description = '', total_copies = 1 } = req.body;
  const copies = Number(total_copies);
  if (!Number.isInteger(copies) || copies < 1 || copies > 100000) {
    return res.status(400).json({ message: 'total_copies debe ser un entero entre 1 y 100000' });
  }

  const result = await BookModel.crear({ title, author, isbn, category, description, total_copies: copies });
  await registrarEventoAsync('CREATE_BOOK', `ID ${result.lastID} - ${title}`);
  res.status(201).json({ id: result.lastID, message: 'Libro creado' });
});

const updateBook = asyncHandler(async (req, res) => {
  const current = await BookModel.obtenerPorId(req.params.id);
  if (!current) return res.status(404).json({ message: 'Libro no encontrado' });

  const title = req.body.title ?? current.title;
  const author = req.body.author ?? current.author;
  const isbn = req.body.isbn ?? current.isbn;
  const category = req.body.category ?? current.category;
  const description = req.body.description ?? current.description;
  const total_copies = req.body.total_copies !== undefined ? Number(req.body.total_copies) : current.total_copies;
  const activeLoans = current.total_copies - current.available_copies;
  const available_copies = req.body.total_copies !== undefined
    ? total_copies - activeLoans
    : (req.body.available_copies !== undefined ? Number(req.body.available_copies) : current.available_copies);

  if (!Number.isInteger(total_copies) || !Number.isInteger(available_copies) || total_copies < 1 || available_copies < 0 || available_copies > total_copies || total_copies < activeLoans) {
    return res.status(400).json({ message: 'Las cantidades deben ser enteros válidos y no pueden ser menores que los préstamos activos' });
  }

  await BookModel.actualizar(req.params.id, { title, author, isbn, category, description, total_copies, available_copies });
  res.json({ message: 'Libro actualizado' });
});

const deleteBook = asyncHandler(async (req, res) => {
  const db = await getDB();
  const linked = await db.get(
    'SELECT (SELECT COUNT(*) FROM loans WHERE book_id = ?) + (SELECT COUNT(*) FROM reservations WHERE book_id = ?) AS total',
    [req.params.id, req.params.id]
  );
  if (linked.total > 0) {
    return res.status(409).json({ message: 'No se puede eliminar un libro con historial de préstamos o reservas; conserva la trazabilidad' });
  }
  const result = await BookModel.eliminarPorId(req.params.id);
  if (!result.changes) return res.status(404).json({ message: 'Libro no encontrado' });
  res.json({ message: 'Libro eliminado' });
});

module.exports = { listBooks, listCategories, getBook, createBook, updateBook, deleteBook };