const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const support = require('../controllers/Support.controller');
const router = Router();
router.get('/notifications/preferences', authenticate, support.preferencesGet);
router.patch('/notifications/preferences', authenticate, support.preferencesUpdate);
module.exports = router;
