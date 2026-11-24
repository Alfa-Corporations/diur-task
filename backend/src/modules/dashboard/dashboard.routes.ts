import { Router } from "express";
import dayjs from "dayjs";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { prisma } from "../../shared/prisma.js";

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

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
      prisma.task.findMany({
        where: {
          userId,
          completedAt: null,
          OR: [{ dueAt: null }, { dueAt: { gte: startOfDay } }],
        },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
        take: 8,
      }),
      prisma.task.count({
        where: { userId, completedAt: null, dueAt: { lt: startOfDay } },
      }),
      prisma.meeting.findMany({
        where: { userId, startsAt: { gte: startOfDay, lte: endOfDay } },
        orderBy: { startsAt: "asc" },
        take: 6,
      }),
      prisma.agreement.findMany({
        where: { userId, completedAt: null },
        orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
        take: 6,
      }),
      prisma.calendarEvent.findMany({
        where: { userId, startsAt: { gte: now.toDate(), lte: endOfWeek } },
        orderBy: { startsAt: "asc" },
        take: 6,
      }),
      prisma.serviceActivity.findMany({
        where: { userId, startsAt: { gte: now.toDate(), lte: endOfWeek } },
        orderBy: { startsAt: "asc" },
        take: 6,
      }),
      prisma.notification.findMany({
        where: { userId, readAt: null },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
      prisma.task.findMany({
        where: { userId, createdAt: { gte: now.startOf("week").toDate(), lte: endOfWeek } },
        select: { completedAt: true, createdAt: true },
      }),
    ]);

    const completedCount = weeklyTasks.filter((task) => task.completedAt).length;
    response.json({
      data: {
        pendingTasks,
        overdueTasks,
        meetings,
        agreements,
        events,
        activities,
        notifications,
        weekly: {
          created: weeklyTasks.length,
          completed: completedCount,
        },
      },
    });
  }),
);
