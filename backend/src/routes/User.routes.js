const { Router } = require('express');
const controller = require('../controllers/User.controller');
const { authenticate, requirePlatformAdmin } = require('../middlewares/auth.middleware');

const router = Router();

router.post('/auth/register', controller.register);
router.post('/auth/login', controller.login);
router.post('/auth/logout', authenticate, controller.logout);
router.post('/auth/refresh', controller.refresh);
router.get('/auth/me', authenticate, controller.me);
router.post('/auth/password/forgot', controller.forgotPassword);
router.post('/auth/password/reset', controller.resetPassword);
router.post('/auth/password/change', authenticate, controller.changePassword);

router.post('/users', authenticate, requirePlatformAdmin, controller.create);
router.get('/users/:id', authenticate, requirePlatformAdmin, controller.get);
router.get('/users', authenticate, requirePlatformAdmin, controller.getAll);
router.put('/users/:id', authenticate, requirePlatformAdmin, controller.update);
router.delete('/users/:id', authenticate, requirePlatformAdmin, controller.delete);

module.exports = router;
