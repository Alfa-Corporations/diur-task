import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/shared/prisma.js";

describe("private task ownership", () => {
  const suffix = randomUUID();
  const firstEmail = `first-${suffix}@example.test`;
  const secondEmail = `second-${suffix}@example.test`;
  const password = "a-long-test-password-42";
  const firstAgent = request.agent(app);
  const secondAgent = request.agent(app);
  let firstTaskId: string;
  let firstSessionId: string;
  let firstRefreshCookie: string;
  let secondRefreshCookie: string;
  let databaseReady = false;

  beforeAll(async () => {
    await prisma.$connect();
    databaseReady = true;
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: firstEmail, password })
      .expect(201);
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
    if (databaseReady) {
      await prisma.user.deleteMany({ where: { email: { in: [firstEmail, secondEmail] } } });
    }
    await prisma.$disconnect();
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
    const task = await prisma.task.findUnique({ where: { id: firstTaskId } });
    expect(task?.title).toBe("Private task");
  });

  it("rejects unauthenticated access to private tasks", async () => {
    await request(app).get("/api/v1/tasks").expect(401);
  });
});
