const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/loans.controller');
const { requireFields, validateId } = require('../middlewares/validator');
const { requireAuth, requireRole } = require('../middlewares/auth');

router.get('/loans', requireAuth, ctrl.listLoans);
router.post('/loans', requireAuth, requireFields(['book_id']), ctrl.createLoan);
router.put('/loans/:id/return', requireAuth, validateId, ctrl.returnLoan);
router.get('/reservations', requireAuth, ctrl.listReservations);
router.post('/reservations', requireAuth, requireFields(['book_id']), ctrl.createReservation);
router.delete('/reservations/:id', requireAuth, validateId, ctrl.cancelReservation);
router.get('/dashboard', requireAuth, requireRole('admin', 'librarian'), ctrl.getDashboard);

module.exports = router;