import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { prisma } from "../../shared/prisma.js";

export const reportsRouter = Router();
reportsRouter.use(authenticate);

reportsRouter.get(
  "/summary",
  asyncHandler(async (request, response) => {
    const query = z
      .object({ from: z.string().datetime().optional(), to: z.string().datetime().optional() })
      .parse(request.query);
    const userId = request.auth!.userId;
    const range =
      query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {};

    const [tasks, meetings, agreements, activities, goals, habits] = await Promise.all([
      prisma.task.findMany({ where: { userId, ...range } }),
      prisma.meeting.findMany({ where: { userId, ...range } }),
      prisma.agreement.findMany({ where: { userId, ...range } }),
      prisma.serviceActivity.findMany({ where: { userId, ...range } }),
      prisma.personalGoal.findMany({ where: { userId, deletedAt: null } }),
      prisma.habit.findMany({ where: { userId, deletedAt: null }, include: { logs: true } }),
    ]);
    const now = new Date();
    response.json({
      data: {
        tasks: {
          completed: tasks.filter((task) => task.completedAt).length,
          pending: tasks.filter((task) => !task.completedAt).length,
          overdue: tasks.filter((task) => !task.completedAt && task.dueAt && task.dueAt < now)
            .length,
        },
        agreements: {
          completed: agreements.filter((agreement) => agreement.completedAt).length,
          pending: agreements.filter((agreement) => !agreement.completedAt).length,
        },
        meetings: {
          completed: meetings.filter((meeting) => meeting.status === "COMPLETED").length,
          scheduled: meetings.filter((meeting) => meeting.status === "SCHEDULED").length,
        },
        activities: {
          scheduled: activities.filter((activity) => activity.status !== "CANCELLED").length,
          completed: activities.filter((activity) => activity.status === "COMPLETED").length,
        },
        goals: {
          completed: goals.filter((goal) => goal.completedAt).length,
          inProgress: goals.filter((goal) => !goal.completedAt).length,
        },
        habits: {
          active: habits.filter((habit) => habit.active).length,
          completions: habits.reduce((total, habit) => total + habit.logs.length, 0),
        },
      },
    });
  }),
);

reportsRouter.get(
  "/export",
  asyncHandler(async (request, response) => {
    const query = z
      .object({ format: z.enum(["csv", "json"]).default("csv"), types: z.string().optional() })
      .parse(request.query);
    const userId = request.auth!.userId;
    const types = new Set((query.types ?? "tasks").split(",").map((value) => value.trim()));
    const result: Record<string, unknown[]> = {};
    if (types.has("tasks")) result.tasks = await prisma.task.findMany({ where: { userId } });
    if (types.has("meetings"))
      result.meetings = await prisma.meeting.findMany({ where: { userId } });
    if (types.has("agreements"))
      result.agreements = await prisma.agreement.findMany({ where: { userId } });
    if (types.has("activities"))
      result.activities = await prisma.serviceActivity.findMany({ where: { userId } });
    if (types.has("goals"))
      result.goals = await prisma.personalGoal.findMany({ where: { userId, deletedAt: null } });
    if (types.has("habits"))
      result.habits = await prisma.habit.findMany({
        where: { userId, deletedAt: null },
        include: { logs: true },
      });

    if (query.format === "json") {
      response.setHeader("Content-Disposition", 'attachment; filename="diur-task-export.json"');
      response.type("application/json").send(JSON.stringify(result, null, 2));
      return;
    }

    const rows: string[] = [];
    Object.entries(result).forEach(([section, records]) => {
      rows.push(`"${section}"`);
      records.forEach((record) => {
        const value = record as Record<string, unknown>;
        rows.push(
          Object.entries(value)
            .filter(([key]) => key !== "passwordHash")
            .map(([key, field]) => `"${key}",${JSON.stringify(field ?? "")}`)
            .join(";"),
        );
      });
      rows.push("");
    });
    response.setHeader("Content-Disposition", 'attachment; filename="diur-task-export.csv"');
    response.type("text/csv").send(rows.join("\n"));
  }),
);
