const { Router } = require('express');
const controller = require('../controllers/PlatformAdmin.controller');
const { authenticate, requirePlatformAdmin } = require('../middlewares/auth.middleware');
const router = Router();

router.get('/admin/users', authenticate, requirePlatformAdmin, controller.getMembers);
router.patch('/admin/users/:id', authenticate, requirePlatformAdmin, controller.updateMember);

module.exports = router;
