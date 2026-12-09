const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const controller = require('../controllers/Reports.controller');
const router = Router();
router.get('/reports/summary', authenticate, controller.summary);
router.get('/reports/export', authenticate, controller.exportData);
module.exports = router;
