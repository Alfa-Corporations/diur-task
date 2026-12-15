const { Op } = require("sequelize");
const db = require("../utils/database");
const {
  Task,
  CalendarEvent,
  Meeting,
  Activity,
  Notification,
  NotificationPreference,
} = require("../models");

const BATCH_SIZE = 50;
const REMINDER_SOURCES = [
  { Model: Task, kind: "task", preference: "tasks", startField: null },
  { Model: CalendarEvent, kind: "calendar-event", preference: "activities", startField: "startsAt" },
  { Model: Meeting, kind: "meeting", preference: "meetings", startField: "startsAt" },
  { Model: Activity, kind: "activity", preference: "activities", startField: "startsAt" },
];

/** Returns the local hour for a valid IANA timezone. */
function localHour(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Number(parts.find((part) => part.type === "hour")?.value);
}

/** Checks a member's configured notification delivery window, including overnight windows. */
function isWithinDeliveryWindow(date, preferences) {
  const hour = localHour(date, preferences.timeZone || "UTC");
  const start = preferences.allowedStartHour;
  const end = preferences.allowedEndHour;
  if (start === end) return true;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

/** Processes due reminders under row locks and creates one private in-app notification per source. */
async function processReminderSource({ Model, kind, preference, startField }, now = new Date()) {
  return db.transaction(async (transaction) => {
    const where = {
      reminderAt: { [Op.lte]: now },
      reminderSentAt: null,
      deletedAt: null,
    };
    if (Model === Task) {
      where.status = { [Op.notIn]: ["COMPLETED", "CANCELLED"] };
    } else if (Model === Meeting) {
      where.status = { [Op.notIn]: ["COMPLETED", "CANCELLED"] };
    } else if (Model === Activity) {
      where.status = { [Op.notIn]: ["COMPLETED", "CANCELLED"] };
    }

    const rows = await Model.findAll({
      where,
      order: [["reminderAt", "ASC"]],
      limit: BATCH_SIZE,
      transaction,
      lock: transaction.LOCK.UPDATE,
      skipLocked: true,
    });
    let delivered = 0;
    for (const row of rows) {
      const [preferences] = await NotificationPreference.findOrCreate({
        where: { userId: row.userId },
        defaults: { userId: row.userId },
        transaction,
      });
      const enabled =
        preferences.remindersEnabled &&
        preferences[preference] &&
        !(Model === Task && row.dueAt && new Date(row.dueAt) < now && !preferences.deadlines);
      if (!enabled) {
        await row.update({ reminderSentAt: now }, { transaction });
        continue;
      }
      if (startField && new Date(row[startField]) <= now) {
        await row.update({ reminderSentAt: now }, { transaction });
        continue;
      }
      if (!isWithinDeliveryWindow(now, preferences)) continue;

      const sourceKey = `reminder:${kind}:${row.id}:${new Date(row.reminderAt).getTime()}`;
      await Notification.findOrCreate({
        where: { sourceKey },
        defaults: {
          userId: row.userId,
          title: kind === "task" ? "Recordatorio de tarea" : "Compromiso próximo",
          body: row.title,
          sourceKey,
        },
        transaction,
      });
      await row.update({ reminderSentAt: now }, { transaction });
      delivered += 1;
    }
    return delivered;
  });
}

/** Runs all due reminder categories once; failures are surfaced to the server log. */
async function processDueReminders(now = new Date()) {
  let delivered = 0;
  for (const source of REMINDER_SOURCES) {
    delivered += await processReminderSource(source, now);
  }
  return delivered;
}

/** Starts the in-app reminder worker and returns a cleanup function for server shutdown. */
function startReminderScheduler(intervalMs = 60_000) {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await processDueReminders();
    } catch (error) {
      console.error("Reminder scheduler failed:", error);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(run, intervalMs);
  timer.unref();
  void run();
  return () => clearInterval(timer);
}

module.exports = {
  isWithinDeliveryWindow,
  processReminderSource,
  processDueReminders,
  startReminderScheduler,
};
