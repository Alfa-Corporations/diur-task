const { Router } = require('express');
const controller = require('../controllers/Calling.controller');
const { authenticate, requirePlatformAdmin } = require('../middlewares/auth.middleware');
const router = Router();

router.get('/callings/active', controller.listActive);
router.get('/admin/callings', authenticate, requirePlatformAdmin, controller.getAll);
router.post('/admin/callings', authenticate, requirePlatformAdmin, controller.create);
router.patch('/admin/callings/:id', authenticate, requirePlatformAdmin, controller.update);
router.delete('/admin/callings/:id', authenticate, requirePlatformAdmin, controller.deactivate);

module.exports = router;
