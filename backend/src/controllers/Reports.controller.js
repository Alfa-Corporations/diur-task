const models = require('../models');

/** Ejecuta la operacion local de summary y documenta su uso en el proyecto. */
const summary = async (req, res) => {
  const [tasks, agreements, meetings, activities, goals, habits] = await Promise.all([
    models.Task.findAll({ where: { userId: req.userId, deletedAt: null } }),
    models.Agreement.findAll({ where: { userId: req.userId, deletedAt: null } }),
    models.Meeting.findAll({ where: { userId: req.userId, deletedAt: null } }),
    models.Activity.findAll({ where: { userId: req.userId, deletedAt: null } }),
    models.Goal.findAll({ where: { userId: req.userId, deletedAt: null } }),
    models.Habit.findAll({ where: { userId: req.userId, deletedAt: null } }),
  ]);
  const now = new Date();
  res.json({ status: 200, data: {
    tasks: { completed: tasks.filter(t => t.completedAt).length, pending: tasks.filter(t => !t.completedAt).length, overdue: tasks.filter(t => !t.completedAt && t.dueAt && new Date(t.dueAt) < now).length },
    agreements: { completed: agreements.filter(a => a.completedAt).length, pending: agreements.filter(a => !a.completedAt).length },
    meetings: { completed: meetings.filter(m => m.status === 'COMPLETED').length, scheduled: meetings.filter(m => m.status === 'SCHEDULED').length },
    activities: { scheduled: activities.filter(a => a.status === 'PLANNED').length, completed: activities.filter(a => a.status === 'COMPLETED').length },
    goals: { completed: goals.filter(g => g.status === 'COMPLETED').length, inProgress: goals.filter(g => g.status !== 'COMPLETED').length },
    habits: { active: habits.filter(h => h.status !== 'CANCELLED').length, completions: habits.reduce((sum, h) => sum + (h.currentValue || 0), 0) },
  } });
};

/** Genera o exporta la salida producida por exportData. */
const exportData = async (req, res) => {
  const tasks = await models.Task.findAll({ where: { userId: req.userId, deletedAt: null }, raw: true });
  const format = req.query.format === 'json' ? 'json' : 'csv';
  res.setHeader('Content-Disposition', `attachment; filename="diur-task-export.${format}"`);
  res.type(format === 'json' ? 'application/json' : 'text/csv');
  res.send(format === 'json'
    ? JSON.stringify(tasks)
    : `id,title,status,completedAt\n${tasks.map(t => [t.id, `"${(t.title || '').replace(/"/g, '""')}"`, t.status, t.completedAt || ''].join(',')).join('\n')}`);
};

module.exports = { summary, exportData };
