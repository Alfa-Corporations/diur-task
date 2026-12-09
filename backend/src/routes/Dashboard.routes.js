const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const support = require('../controllers/Support.controller');
const router = Router();
router.get('/dashboard/summary', authenticate, support.dashboard);
module.exports = router;
