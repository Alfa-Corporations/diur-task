import { Router } from "express";
import dayjs from "dayjs";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { query } from "../../shared/db.js";

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

/** Atiende solicitudes GET en /summary. */
dashboardRouter.get(
  "/summary",
  asyncHandler(async (request, response) => {
    const userId = request.auth!.userId;
    const now = dayjs();
    const startOfDay = now.startOf("day").toDate();
    const endOfDay = now.endOf("day").toDate();
    const endOfWeek = now.endOf("week").toDate();

    const [
      pendingTasks,
      overdueTasks,
      meetings,
      agreements,
      events,
      activities,
      notifications,
      weeklyTasks,
    ] = await Promise.all([
      query(
        `SELECT * FROM "Task" WHERE "userId" = $1 AND "completedAt" IS NULL AND ("dueAt" IS NULL OR "dueAt" >= $2) ORDER BY "dueAt" ASC NULLS FIRST, "createdAt" DESC LIMIT 8`,
        [userId, startOfDay],
      ),
      query(
        `SELECT COUNT(*)::int AS "count" FROM "Task" WHERE "userId" = $1 AND "completedAt" IS NULL AND "dueAt" < $2`,
        [userId, startOfDay],
      ),
      query(
        `SELECT * FROM "Meeting" WHERE "userId" = $1 AND "startsAt" >= $2 AND "startsAt" <= $3 ORDER BY "startsAt" ASC LIMIT 6`,
        [userId, startOfDay, endOfDay],
      ),
      query(
        `SELECT * FROM "Agreement" WHERE "userId" = $1 AND "completedAt" IS NULL ORDER BY "dueAt" ASC NULLS FIRST, "createdAt" DESC LIMIT 6`,
        [userId],
      ),
      query(
        `SELECT * FROM "CalendarEvent" WHERE "userId" = $1 AND "startsAt" >= $2 AND "startsAt" <= $3 ORDER BY "startsAt" ASC LIMIT 6`,
        [userId, now.toDate(), endOfWeek],
      ),
      query(
        `SELECT * FROM "ServiceActivity" WHERE "userId" = $1 AND "startsAt" >= $2 AND "startsAt" <= $3 ORDER BY "startsAt" ASC LIMIT 6`,
        [userId, now.toDate(), endOfWeek],
      ),
      query(
        `SELECT * FROM "Notification" WHERE "userId" = $1 AND "readAt" IS NULL ORDER BY "createdAt" DESC LIMIT 6`,
        [userId],
      ),
      query(
        `SELECT "completedAt", "createdAt" FROM "Task" WHERE "userId" = $1 AND "createdAt" >= $2 AND "createdAt" <= $3`,
        [userId, now.startOf("week").toDate(), endOfWeek],
      ),
    ]);

    /** Implementa la operación local denominada completedCount. */
    const completedCount = weeklyTasks.rows.filter((task) => task.completedAt).length;
    response.json({
      data: {
        pendingTasks: pendingTasks.rows,
        overdueTasks: overdueTasks.rows[0]!.count,
        meetings: meetings.rows,
        agreements: agreements.rows,
        events: events.rows,
        activities: activities.rows,
        notifications: notifications.rows,
        weekly: {
          created: weeklyTasks.rows.length,
          completed: completedCount,
        },
      },
    });
  }),
);
