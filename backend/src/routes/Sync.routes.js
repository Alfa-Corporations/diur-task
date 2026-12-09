const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const models = require('../models');
const router = Router();
router.post('/sync/operations', authenticate, async (req, res, next) => {
  try {
    const registry = { task: models.Task, meeting: models.Meeting, agreement: models.Agreement, activity: models.Activity, 'calendar-event': models.CalendarEvent, goal: models.Goal, habit: models.Habit, 'diary-entry': models.DiaryEntry, 'scripture-study': models.ScriptureStudy, 'library-item': models.LibraryItem };
    const Model = registry[req.body.entityType];
    if (!Model) return next({ status: 400, message: 'Tipo de entidad no soportado' });
    if (req.body.action === 'delete') {
      const item = await Model.findOne({ where: { id: req.body.entityId, userId: req.userId } });
      if (item) await item.update({ deletedAt: new Date() });
    } else if (req.body.action === 'create') {
      await Model.create({ ...req.body.payload, id: req.body.entityId, userId: req.userId });
    } else {
      const item = await Model.findOne({ where: { id: req.body.entityId, userId: req.userId, deletedAt: null } });
      if (!item) return next({ status: 404, message: 'Registro no encontrado' });
      if (req.body.baseVersion && item.version !== req.body.baseVersion) return res.status(409).json({ status: 409, data: item });
      await item.update({ ...req.body.payload, version: (item.version || 1) + 1 });
    }
    res.json({ status: 200, data: { operationId: req.body.operationId } });
  } catch (error) { next({ status: 400, message: 'Error al sincronizar', errorContent: error }); }
});
module.exports = router;
