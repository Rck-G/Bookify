const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/auth.controller');
const { requireFields } = require('../middlewares/validator');
const { requireAuth } = require('../middlewares/auth');

router.post('/register', ctrl.register);
router.post('/login', requireFields(['email', 'password']), ctrl.login);
router.get('/me', requireAuth, ctrl.me);
router.put('/me', requireAuth, ctrl.updateMe);

module.exports = router;