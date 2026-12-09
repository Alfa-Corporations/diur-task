const { Router } = require('express');
const controller = require('../controllers/Task.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const router = Router();

router.post('/tasks', authenticate, controller.create);
router.get('/tasks/:id', authenticate, controller.get);
router.get('/tasks', authenticate, controller.getAll);
router.patch('/tasks/:id', authenticate, controller.update);
router.put('/tasks/:id', authenticate, controller.update);
router.delete('/tasks/:id', authenticate, controller.delete);

module.exports = router;
