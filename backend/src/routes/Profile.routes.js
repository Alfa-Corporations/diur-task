const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const support = require('../controllers/Support.controller');
const router = Router();
router.patch('/profile', authenticate, support.profile);
router.get('/profile/sessions', authenticate, support.sessions);
router.delete('/profile/sessions/:id', authenticate, support.revokeSession);
module.exports = router;
