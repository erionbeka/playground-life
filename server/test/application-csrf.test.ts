// @vitest-environment node
import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../index.ts";

describe("application-wide CSRF origin guard", () => {
  const app = createApp();

  it("rejects cookie-authenticated mutations without Origin or Referer before route handlers", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", "access_token=invalid-token")
      .expect(403);

    expect(response.body.error).toBe("Request origin is required for cookie authentication");
  });

  it("allows a configured-origin request to reach authentication", async () => {
    await request(app)
      .post("/api/auth/logout")
      .set("Cookie", "access_token=invalid-token")
      .set("Origin", "http://localhost:8080")
      .expect(401);
  });

  it("preserves explicit Bearer-token client behavior", async () => {
    await request(app)
      .post("/api/auth/logout")
      .set("Authorization", "Bearer invalid-token")
      .set("Origin", "https://untrusted.example")
      .expect(401);
  });
});
