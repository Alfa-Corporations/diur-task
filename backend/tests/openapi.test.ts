import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("OpenAPI documentation", () => {
  it("serves the API specification with production and development servers", async () => {
    const response = await request(app).get("/api/openapi.json").expect(200);

    expect(response.body.openapi).toBe("3.0.3");
    expect(response.body.servers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: "http://localhost:8003" }),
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
