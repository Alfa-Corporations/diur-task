const models = require('../models');
const { Op } = require('sequelize');

module.exports = {
  dashboard: async (req, res) => {
    const now = new Date();
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - 7);
    const [tasks, meetings, agreements, events, notifications] = await Promise.all([
      models.Task.findAll({ where: { userId: req.userId, deletedAt: null } }),
      models.Meeting.findAll({ where: { userId: req.userId, deletedAt: null } }),
      models.Agreement.findAll({ where: { userId: req.userId, deletedAt: null } }),
      models.CalendarEvent.findAll({ where: { userId: req.userId, deletedAt: null } }),
      models.Notification.findAll({ where: { userId: req.userId }, order: [['createdAt', 'DESC']], limit: 20 }),
    ]);
    res.json({ status: 200, data: {
      pendingTasks: tasks.filter(t => !t.completedAt),
      overdueTasks: tasks.filter(t => !t.completedAt && t.dueAt && new Date(t.dueAt) < now).length,
      meetings: meetings.filter(m => new Date(m.startsAt) >= new Date(now.toDateString())),
      agreements: agreements.filter(a => !a.completedAt),
      events: events.filter(e => new Date(e.startsAt) >= now),
      notifications,
      weekly: { created: tasks.filter(t => new Date(t.createdAt) >= weekStart).length, completed: tasks.filter(t => t.completedAt && new Date(t.completedAt) >= weekStart).length },
    } });
  },
  profile: async (req, res) => {
    await req.user.update({ displayName: req.body.displayName });
    res.json({ status: 200, data: { user: req.user.toSafeJSON() } });
  },
  sessions: async (req, res) => {
    const sessions = await models.RefreshSession.findAll({ where: { userId: req.userId, revokedAt: null } });
    res.json({ status: 200, data: { sessions: sessions.map(s => ({ id: s.id, createdAt: s.createdAt, expiresAt: s.expiresAt, current: false })) } });
  },
  revokeSession: async (req, res) => {
    await models.RefreshSession.update({ revokedAt: new Date() }, { where: { id: req.params.id, userId: req.userId } });
    res.status(204).send();
  },
  preferencesGet: async (req, res) => {
    const [preferences] = await models.NotificationPreference.findOrCreate({ where: { userId: req.userId }, defaults: { userId: req.userId } });
    res.json({ status: 200, data: { preferences } });
  },
  preferencesUpdate: async (req, res) => {
    const [preferences] = await models.NotificationPreference.findOrCreate({ where: { userId: req.userId }, defaults: { userId: req.userId } });
    await preferences.update(req.body);
    res.json({ status: 200, data: { preferences } });
  },
};
