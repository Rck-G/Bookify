const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/users.controller');
const { requireFields, validateId, validateUser } = require('../middlewares/validator');
const { requireAuth, requireRole } = require('../middlewares/auth');

router.get('/', requireAuth, requireRole('admin', 'librarian'), ctrl.listUsers);
router.post(
  '/',
  requireAuth,
  requireRole('admin', 'librarian'),
  requireFields(['full_name', 'email', 'password']),
  validateUser,
  ctrl.createUser
);
router.put('/:id', requireAuth, requireRole('admin', 'librarian'), validateId, validateUser, ctrl.updateUser);
router.delete('/:id', requireAuth, requireRole('admin', 'librarian'), validateId, ctrl.deleteUser);

module.exports = router;