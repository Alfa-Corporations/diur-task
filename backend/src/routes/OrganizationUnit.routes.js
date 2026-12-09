const { Router } = require('express');
const controller = require('../controllers/OrganizationUnit.controller');
const { authenticate, requirePlatformAdmin } = require('../middlewares/auth.middleware');
const router = Router();

router.get('/units/active', controller.listActive);
router.get('/admin/units', authenticate, requirePlatformAdmin, controller.getAll);
router.post('/admin/units', authenticate, requirePlatformAdmin, controller.create);
router.patch('/admin/units/:id', authenticate, requirePlatformAdmin, controller.update);
router.delete('/admin/units/:id', authenticate, requirePlatformAdmin, controller.delete);

module.exports = router;
