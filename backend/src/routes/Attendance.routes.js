const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { Attendance } = require('../models');
const router = Router();
router.get('/attendance/count', authenticate, async (req, res) => {
  const [row] = await Attendance.findOrCreate({ where: { userId: req.userId }, defaults: { userId: req.userId, count: 0 } });
  res.json({ status: 200, data: { count: row.count } });
});
router.put('/attendance/count', authenticate, async (req, res) => {
  const [row] = await Attendance.findOrCreate({ where: { userId: req.userId }, defaults: { userId: req.userId, count: 0 } });
  await row.update({ count: Math.max(0, Number(req.body.count) || 0) });
  const io = req.app.get('io');
  if (io) io.emit('data:changed', { entityType: 'attendance', action: 'update', entity: { count: row.count }, userId: req.userId });
  res.json({ status: 200, data: { count: row.count } });
});
module.exports = router;
