import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { database, query } from "../src/shared/db.js";

describe("private task ownership", () => {
  const suffix = randomUUID();
  const firstEmail = `first-${suffix}@example.test`;
  const secondEmail = `second-${suffix}@example.test`;
  const password = "a-long-test-password-42";
  const firstAgent = request.agent(app);
  const secondAgent = request.agent(app);
  let firstTaskId: string;
  let firstUserId: string;
  let firstSessionId: string;
  let firstRefreshCookie: string;
  let secondRefreshCookie: string;
  let databaseReady = false;

  beforeAll(async () => {
    await query("SELECT 1");
    databaseReady = true;
    const firstRegistration = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: firstEmail, password })
      .expect(201);
    firstUserId = firstRegistration.body.data.user.id as string;
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: secondEmail, password })
      .expect(201);
    const firstLogin = await firstAgent
      .post("/api/v1/auth/login")
      .send({ email: firstEmail, password })
      .expect(200);
    const setCookies = firstLogin.headers["set-cookie"];
    const cookieList = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
    const refreshCookie = cookieList.find((cookie) => cookie.startsWith("diur_refresh="));
    const refreshCookiePair = refreshCookie?.split(";")[0];
    if (!refreshCookiePair) throw new Error("Login response did not set a refresh cookie");
    firstRefreshCookie = refreshCookiePair;
    firstSessionId = firstRefreshCookie.split("=")[1]!.split(".")[0]!;
    const secondLogin = await secondAgent
      .post("/api/v1/auth/login")
      .send({ email: secondEmail, password })
      .expect(200);
    const secondSetCookies = secondLogin.headers["set-cookie"];
    const secondCookieList = Array.isArray(secondSetCookies)
      ? secondSetCookies
      : secondSetCookies
        ? [secondSetCookies]
        : [];
    const secondCookie = secondCookieList.find((cookie) => cookie.startsWith("diur_refresh="));
    const secondCookiePair = secondCookie?.split(";")[0];
    if (!secondCookiePair) throw new Error("Login response did not set a refresh cookie");
    secondRefreshCookie = secondCookiePair;

    const created = await firstAgent
      .post("/api/v1/tasks")
      .send({ title: "Private task" })
      .expect(201);
    firstTaskId = created.body.data.task.id as string;
  });

  afterAll(async () => {
    if (databaseReady && firstUserId!) {
      await query(`DELETE FROM "Habit" WHERE "userId" = $1`, [firstUserId]);
      await query(`DELETE FROM "DiaryEntry" WHERE "userId" = $1`, [firstUserId]);
      await query(`DELETE FROM "ScriptureStudy" WHERE "userId" = $1`, [firstUserId]);
      await query(`DELETE FROM "LibraryItem" WHERE "userId" = $1`, [firstUserId]);
      await query(`DELETE FROM "SyncOperation" WHERE "userId" = $1`, [firstUserId]);
      await query(`DELETE FROM "IdempotencyRecord" WHERE "userId" = $1`, [firstUserId]);
      await query(`DELETE FROM "User" WHERE "email" = ANY($1::text[])`, [
        [firstEmail, secondEmail],
      ]);
    }
    await database.close();
  });

  it("rotates refresh tokens and rejects reuse", async () => {
    await firstAgent.post("/api/v1/auth/refresh").expect(200);
    await request(app).post("/api/v1/auth/refresh").set("Cookie", firstRefreshCookie).expect(401);
  });

  it("does not revoke another session with a forged refresh cookie", async () => {
    const refreshToken = secondRefreshCookie.split("=")[1]?.split(";")[0];
    const sessionId = refreshToken?.split(".")[0];
    if (!sessionId) throw new Error("Refresh cookie did not contain a session ID");

    await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", `diur_refresh=${sessionId}.forged-secret`)
      .expect(204);
    await secondAgent.post("/api/v1/auth/refresh").expect(200);
  });

  it("does not list another user's task", async () => {
    const response = await secondAgent.get("/api/v1/tasks").expect(200);
    expect(response.body.data.tasks).toHaveLength(0);
  });

  it("isolates preferences and sessions between accounts", async () => {
    await firstAgent
      .patch("/api/v1/profile/preferences")
      .send({ timezone: "America/Santiago" })
      .expect(200);
    const secondPreferences = await secondAgent.get("/api/v1/profile/preferences").expect(200);
    expect(secondPreferences.body.data.preferences.timezone).toBe("UTC");

    const secondSessions = await secondAgent.get("/api/v1/profile/sessions").expect(200);
    expect(
      secondSessions.body.data.sessions.map((session: { id: string }) => session.id),
    ).not.toContain(firstSessionId);
    await secondAgent.delete(`/api/v1/profile/sessions/${firstSessionId}`).expect(404);
  });

  it("does not allow another user to modify or delete the task", async () => {
    await secondAgent.patch(`/api/v1/tasks/${firstTaskId}`).send({ title: "Stolen" }).expect(404);
    await secondAgent.delete(`/api/v1/tasks/${firstTaskId}`).expect(404);
    const task = await query<{ title: string } & import("pg").QueryResultRow>(
      `SELECT "title" FROM "Task" WHERE "id" = $1`,
      [firstTaskId],
    );
    expect(task.rows[0]?.title).toBe("Private task");
  });

  it("round-trips related records using PostgreSQL queries", async () => {
    const startsAt = "2030-01-02T10:00:00.000Z";
    const meetingResponse = await firstAgent
      .post("/api/v1/meetings")
      .send({ title: "pg meeting", startsAt })
      .expect(201);
    const meetingId = meetingResponse.body.data.meeting.id as string;
    await firstAgent
      .post(`/api/v1/meetings/${meetingId}/items`)
      .send({ title: "Agenda item" })
      .expect(201);
    await firstAgent
      .put(`/api/v1/meetings/${meetingId}/minutes`)
      .send({ title: "Minutes", content: "Meeting notes" })
      .expect(200);

    const agreementResponse = await firstAgent
      .post("/api/v1/agreements")
      .send({ title: "pg agreement", meetingId })
      .expect(201);
    const agreementId = agreementResponse.body.data.agreement.id as string;
    await firstAgent
      .post("/api/v1/tasks")
      .send({ title: "pg linked task", meetingId, agreementId })
      .expect(201);
    const agreements = await firstAgent.get("/api/v1/agreements").expect(200);
    expect(agreements.body.data.agreements[0].meeting.id).toBe(meetingId);
    expect(agreements.body.data.agreements[0].tasks).toHaveLength(1);
    const meetings = await firstAgent.get("/api/v1/meetings").expect(200);
    expect(meetings.body.data.meetings[0].agendaItems).toHaveLength(1);
    expect(meetings.body.data.meetings[0].minutes.content).toBe("Meeting notes");

    await firstAgent
      .post("/api/v1/activities")
      .send({ title: "pg activity", kind: "SERVICE", startsAt })
      .expect(201);
    const calendarResponse = await firstAgent
      .post("/api/v1/calendar/events")
      .send({ title: "pg event", category: "MEETING", startsAt })
      .expect(201);
    const eventId = calendarResponse.body.data.event.id as string;
    await firstAgent
      .patch(`/api/v1/calendar/events/${eventId}`)
      .send({ title: "updated event" })
      .expect(200);

    const goalResponse = await firstAgent
      .post("/api/v1/goals")
      .send({ title: "pg goal", targetValue: 5 })
      .expect(201);
    const goalId = goalResponse.body.data.goal.id as string;
    await firstAgent.post(`/api/v1/goals/${goalId}/progress`).send({ value: 2 }).expect(201);
    const goals = await firstAgent.get("/api/v1/goals").expect(200);
    expect(goals.body.data.goals[0].progress).toHaveLength(1);

    const habitResponse = await firstAgent
      .post("/api/v1/habits")
      .send({ title: "pg habit", repeatRule: "DAILY" })
      .expect(201);
    const habitId = habitResponse.body.data.habit.id as string;
    await firstAgent.post(`/api/v1/habits/${habitId}/log`).send({}).expect(201);
    const habits = await firstAgent.get("/api/v1/habits").expect(200);
    expect(habits.body.data.habits[0].logs).toHaveLength(1);

    await firstAgent
      .post("/api/v1/personal/diary")
      .send({ title: "pg diary", content: "private note", tags: ["pg"] })
      .expect(201);
    const diary = await firstAgent.get("/api/v1/personal/diary?search=private").expect(200);
    expect(diary.body.data.entries).toHaveLength(1);
    await firstAgent
      .post("/api/v1/personal/library")
      .send({ title: "pg library", tags: ["resource"] })
      .expect(201);
    const library = await firstAgent.get("/api/v1/personal/library?search=pg").expect(200);
    expect(library.body.data.items).toHaveLength(1);
    await firstAgent
      .post("/api/v1/personal/scripture")
      .send({ reference: "pg reference" })
      .expect(201);
    const scripture = await firstAgent.get("/api/v1/personal/scripture?search=pg").expect(200);
    expect(scripture.body.data.entries).toHaveLength(1);

    await firstAgent.patch("/api/v1/notifications/preferences").send({ tasks: false }).expect(200);
    await firstAgent
      .post("/api/v1/sync/operations")
      .send({
        operationId: `pg-${suffix}`,
        entityType: "task",
        entityId: firstTaskId,
        action: "update",
        payload: {},
      })
      .expect(202);
    await firstAgent
      .post("/api/v1/sync/operations")
      .send({
        operationId: `pg-${suffix}`,
        entityType: "task",
        entityId: firstTaskId,
        action: "update",
        payload: {},
      })
      .expect(200);
    await firstAgent.get("/api/v1/reports/summary").expect(200);
    await firstAgent.get("/api/v1/dashboard/summary").expect(200);
  });

  it("rejects unauthenticated access to private tasks", async () => {
    await request(app).get("/api/v1/tasks").expect(401);
  });
});
