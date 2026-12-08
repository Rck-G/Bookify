const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/books.controller');
const { requireFields, validateId, validateBook } = require('../middlewares/validator');
const { requireAuth, requireRole } = require('../middlewares/auth');

router.get('/', ctrl.listBooks);
router.get('/categories', ctrl.listCategories);
router.get('/:id', validateId, ctrl.getBook);
router.post(
  '/',
  requireAuth,
  requireRole('admin', 'librarian'),
  requireFields(['title', 'author', 'isbn', 'category']),
  validateBook,
  ctrl.createBook
);
router.put('/:id', requireAuth, requireRole('admin', 'librarian'), validateId, validateBook, ctrl.updateBook);
router.delete('/:id', requireAuth, requireRole('admin', 'librarian'), validateId, ctrl.deleteBook);

module.exports = router;