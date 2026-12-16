// @vitest-environment node
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../index.ts";

describe("request observability and metrics access", () => {
  const app = createApp();

  beforeEach(() => {
    process.env.METRICS_TOKEN = "metrics-test-token-not-for-production";
  });

  it("returns a request ID header for API requests", async () => {
    const response = await request(app).get("/health").expect(200);
    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("rejects missing or incorrect metrics tokens", async () => {
    await request(app).get("/api/metrics").expect(403);
    await request(app)
      .get("/api/metrics")
      .set("x-metrics-token", "incorrect")
      .expect(403);
  });
});
