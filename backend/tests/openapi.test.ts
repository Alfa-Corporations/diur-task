import request from "supertest";
import { describe, expect, it } from "vitest";

const frontendOrigin = "https://frontend-origin.example.test";
process.env.FRONTEND_ORIGINS = [process.env.FRONTEND_ORIGINS, frontendOrigin]
  .filter(Boolean)
  .join(",");
const { app } = await import("../src/app.js");

describe("OpenAPI documentation", () => {
  it("does not grant credentialed CORS access to unconfigured origins", async () => {
    const response = await request(app)
      .options("/api/v1/auth/register")
      .set("Origin", "https://untrusted-origin.example.test")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type")
      .expect(403);

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows preflight requests from configured frontend origins", async () => {
    const response = await request(app)
      .options("/api/v1/auth/register")
      .set("Origin", frontendOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type")
      .expect(204);

    expect(response.headers["access-control-allow-origin"]).toBe(frontendOrigin);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("serves the API specification with production and development servers", async () => {
    const response = await request(app).get("/api/openapi.json").expect(200);

    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.servers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: "http://localhost:1811" }),
        expect.objectContaining({ url: "https://diurtask.alfauzcat.com" }),
      ]),
    );
    expect(response.body.paths).toHaveProperty("/api/v1/auth/login");
    expect(response.body.paths).toHaveProperty("/api/v1/sync/operations");
    expect(response.body.paths["/api/v1/tasks"].post.requestBody).toBeDefined();
    expect(response.body.paths["/api/v1/sync/operations"].post.responses).toHaveProperty("200");
    expect(
      response.body.paths["/api/v1/reports/export"].get.responses["200"].content,
    ).toHaveProperty("text/csv");
  });

  it("serves the interactive Swagger UI", async () => {
    const response = await request(app).get("/api/docs/").expect(200);

    expect(response.headers["content-type"]).toMatch(/text\/html/);
    expect(response.text).toContain("DIUR TASK API - Swagger");
  });
});
