import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { query as dbQuery } from "../../shared/db.js";

export const reportsRouter = Router();
reportsRouter.use(authenticate);

/** Atiende solicitudes GET en /summary. */
reportsRouter.get(
  "/summary",
  asyncHandler(async (request, response) => {
    /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
    const query = z
      .object({ from: z.string().datetime().optional(), to: z.string().datetime().optional() })
      .parse(request.query);
    const userId = request.auth!.userId;
    const values: unknown[] = [userId];
    const conditions =
      query.from || query.to
        ? (() => {
            const clauses = [`"userId" = $1`];
            if (query.from) {
              values.push(new Date(query.from));
              clauses.push(`"createdAt" >= $${values.length}`);
            }
            if (query.to) {
              values.push(new Date(query.to));
              clauses.push(`"createdAt" <= $${values.length}`);
            }
            return clauses.join(" AND ");
          })()
        : `"userId" = $1`;

    const [tasks, meetings, agreements, activities, goals, habits] = await Promise.all([
      dbQuery(`SELECT * FROM "Task" WHERE ${conditions}`, values),
      dbQuery(`SELECT * FROM "Meeting" WHERE ${conditions}`, values),
      dbQuery(`SELECT * FROM "Agreement" WHERE ${conditions}`, values),
      dbQuery(`SELECT * FROM "ServiceActivity" WHERE ${conditions}`, values),
      dbQuery(`SELECT * FROM "PersonalGoal" WHERE "userId" = $1 AND "deletedAt" IS NULL`, [userId]),
      dbQuery(
        `SELECT h.*, COALESCE((SELECT jsonb_agg(to_jsonb(l)) FROM "HabitLog" l WHERE l."habitId" = h."id"), '[]'::jsonb) AS "logs"
         FROM "Habit" h WHERE h."userId" = $1 AND h."deletedAt" IS NULL`,
        [userId],
      ),
    ]);
    const taskRows = tasks.rows;
    const meetingRows = meetings.rows;
    const agreementRows = agreements.rows;
    const activityRows = activities.rows;
    const goalRows = goals.rows;
    const habitRows = habits.rows;
    const now = new Date();
    response.json({
      data: {
        tasks: {
          completed: taskRows.filter((task) => task.completedAt).length,
          pending: taskRows.filter((task) => !task.completedAt).length,
          overdue: taskRows.filter((task) => !task.completedAt && task.dueAt && task.dueAt < now)
            .length,
        },
        agreements: {
          completed: agreementRows.filter((agreement) => agreement.completedAt).length,
          pending: agreementRows.filter((agreement) => !agreement.completedAt).length,
        },
        meetings: {
          completed: meetingRows.filter((meeting) => meeting.status === "COMPLETED").length,
          scheduled: meetingRows.filter((meeting) => meeting.status === "SCHEDULED").length,
        },
        activities: {
          scheduled: activityRows.filter((activity) => activity.status !== "CANCELLED").length,
          completed: activityRows.filter((activity) => activity.status === "COMPLETED").length,
        },
        goals: {
          completed: goalRows.filter((goal) => goal.completedAt).length,
          inProgress: goalRows.filter((goal) => !goal.completedAt).length,
        },
        habits: {
          active: habitRows.filter((habit) => habit.active).length,
          completions: habitRows.reduce((total, habit) => total + habit.logs.length, 0),
        },
      },
    });
  }),
);

/** Atiende solicitudes GET en /export. */
reportsRouter.get(
  "/export",
  asyncHandler(async (request, response) => {
    /** Ejecuta una consulta PostgreSQL sobre el pool compartido. */
    const query = z
      .object({ format: z.enum(["csv", "json"]).default("csv"), types: z.string().optional() })
      .parse(request.query);
    const userId = request.auth!.userId;
    /** Implementa la operación local denominada types. */
    const types = new Set((query.types ?? "tasks").split(",").map((value) => value.trim()));
    const result: Record<string, unknown[]> = {};
    if (types.has("tasks"))
      result.tasks = (await dbQuery(`SELECT * FROM "Task" WHERE "userId" = $1`, [userId])).rows;
    if (types.has("meetings"))
      result.meetings = (
        await dbQuery(`SELECT * FROM "Meeting" WHERE "userId" = $1`, [userId])
      ).rows;
    if (types.has("agreements"))
      result.agreements = (
        await dbQuery(`SELECT * FROM "Agreement" WHERE "userId" = $1`, [userId])
      ).rows;
    if (types.has("activities"))
      result.activities = (
        await dbQuery(`SELECT * FROM "ServiceActivity" WHERE "userId" = $1`, [userId])
      ).rows;
    if (types.has("goals"))
      result.goals = (
        await dbQuery(`SELECT * FROM "PersonalGoal" WHERE "userId" = $1 AND "deletedAt" IS NULL`, [
          userId,
        ])
      ).rows;
    if (types.has("habits"))
      result.habits = (
        await dbQuery(
          `SELECT h.*, COALESCE((SELECT jsonb_agg(to_jsonb(l)) FROM "HabitLog" l WHERE l."habitId" = h."id"), '[]'::jsonb) AS "logs"
           FROM "Habit" h WHERE h."userId" = $1 AND h."deletedAt" IS NULL`,
          [userId],
        )
      ).rows;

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
