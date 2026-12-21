import { randomUUID } from "node:crypto";
import { test, expect, request as playwrightRequest, type APIRequestContext } from "@playwright/test";
import { activeGames } from "../src/data/games.ts";

const baseURL = "http://127.0.0.1:8090";
const adminEmail = process.env.SEED_ADMIN_EMAIL || "ci-admin@playground-life.test";
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const password = "CI-only-Clinic-Test-Password-2026!";
const gameId = activeGames[0]?.id;
const gameName = activeGames[0]?.name;

async function apiContext(): Promise<APIRequestContext> {
  return playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: { origin: baseURL, "content-type": "application/json" },
  });
}

async function signIn(api: APIRequestContext, identifier: string, secret: string) {
  const response = await api.post("/api/auth/login", {
    data: { identifier, password: secret },
  });
  expect(response.status(), "login should succeed").toBe(200);
  const body = await response.json();
  expect(body.user).toBeTruthy();
  return body.user as { id: string; role: string; clinicId: string };
}

test.describe("authenticated clinic lifecycle (isolated CI database)", () => {
  test("admin → therapist approval → family completion → persisted review → real browser sign-in", async ({ page }) => {
    test.skip(!adminPassword, "CI seed credentials are required");
    expect(gameId, "an active built-in game must be available").toBeTruthy();
    expect(gameName, "the selected active game must have a display name").toBeTruthy();

    const admin = await apiContext();
    const therapist = await apiContext();
    const parent = await apiContext();

    try {
      const adminUser = await signIn(admin, adminEmail, adminPassword!);
      expect(adminUser.role).toBe("admin");

      const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
      const childResponse = await admin.post("/api/children", {
        data: {
          firstName: "CI",
          displayName: `Lifecycle Child ${suffix}`,
          birthDate: "2018-06-15",
          notes: "Synthetic CI-only test record.",
          personalizationProfile: {},
          skillProfile: {},
          progressionSettings: {},
        },
      });
      expect(childResponse.status()).toBe(201);
      const { id: childId } = await childResponse.json();

      const therapistEmail = `therapist-${suffix}@playground-life.test`;
      const staffResponse = await admin.post("/api/auth/staff", {
        data: { role: "therapist", name: "CI Therapist", email: therapistEmail, password },
      });
      expect(staffResponse.status()).toBe(201);

      const parentPhone = `4477${Number.parseInt(suffix.slice(0, 8), 16).toString().padStart(8, "0")}`;
      const familyResponse = await admin.post("/api/families", {
        data: {
          childId,
          name: "CI Parent",
          relationship: "Parent",
          phoneNumber: parentPhone,
          temporaryPassword: password,
        },
      });
      expect(familyResponse.status()).toBe(201);
      const family = await familyResponse.json();

      const therapistUser = await signIn(therapist, therapistEmail, password);
      expect(therapistUser.role).toBe("therapist");

      const assignmentResponse = await therapist.post("/api/assignments", {
        data: {
          childId,
          assignedFamilyUserId: family.userId,
          type: "homework",
          gameIds: [gameId],
          difficulty: "easy",
          mode: "single",
          notes: "Synthetic lifecycle verification.",
          dueDate: "2027-01-15",
          skillFocus: ["communication"],
          supportLevel: "moderate",
        },
      });
      expect(assignmentResponse.status()).toBe(201);
      const { id: assignmentId } = await assignmentResponse.json();

      const parentUser = await signIn(parent, parentPhone, password);
      expect(parentUser.role).toBe("parent");

      const pendingAssignments = await parent.get("/api/assignments");
      expect(pendingAssignments.status()).toBe(200);
      expect((await pendingAssignments.json()).assignments).toEqual([]);

      const approval = await therapist.post(`/api/assignments/${assignmentId}/approval`, {
        data: { approval: "approved" },
      });
      expect(approval.status()).toBe(200);

      const visibleAssignments = await parent.get("/api/assignments");
      expect(visibleAssignments.status()).toBe(200);
      const visible = (await visibleAssignments.json()).assignments as Array<{ id: string; therapist_approval: string }>;
      expect(visible.some((item) => item.id === assignmentId && item.therapist_approval === "approved")).toBe(true);

      const submissionId = randomUUID();
      const resultResponse = await parent.post(`/api/assignments/${assignmentId}/results`, {
        data: {
          submissionId,
          gameId,
          durationSeconds: 94,
          score: 80,
          interactions: 12,
          metrics: { synthetic: true, completedSteps: 4 },
        },
      });
      expect(resultResponse.status()).toBe(201);
      const result = await resultResponse.json();
      expect(result.submissionId).toBe(submissionId);

      const replayResponse = await parent.post(`/api/assignments/${assignmentId}/results`, {
        data: {
          submissionId,
          gameId,
          durationSeconds: 94,
          score: 80,
          interactions: 12,
          metrics: { synthetic: true, completedSteps: 4 },
        },
      });
      expect(replayResponse.status()).toBe(200);
      expect((await replayResponse.json()).replayed).toBe(true);

      const therapistAssignments = await therapist.get("/api/assignments");
      const therapistRows = (await therapistAssignments.json()).assignments as Array<{
        id: string;
        results: Array<{ id: string; reviewStatus: string; submissionId: string }>;
      }>;
      const persistedResult = therapistRows.find((item) => item.id === assignmentId)?.results?.[0];
      expect(persistedResult).toBeTruthy();
      expect(persistedResult?.submissionId).toBe(submissionId);
      expect(persistedResult?.reviewStatus).toBe("pending");

      const reviewResponse = await therapist.post(
        `/api/assignments/${assignmentId}/results/${result.resultId}/review`,
        { data: { decision: "accepted", rationale: "Synthetic CI lifecycle review." } },
      );
      expect(reviewResponse.status()).toBe(200);
      expect((await reviewResponse.json()).reviewStatus).toBe("accepted");

      const afterReview = await therapist.get("/api/assignments");
      const reviewedRows = (await afterReview.json()).assignments as Array<{
        id: string;
        status: string;
        results: Array<{ id: string; reviewStatus: string }>;
      }>;
      const reviewed = reviewedRows.find((item) => item.id === assignmentId);
      expect(reviewed?.status).toBe("completed");
      expect(reviewed?.results?.[0]?.reviewStatus).toBe("accepted");

      const parentAfterReview = await parent.get("/api/assignments");
      const parentReviewed = (await parentAfterReview.json()).assignments as Array<{
        id: string;
        results: Array<{ reviewStatus: string }>;
      }>;

      expect(parentReviewed.find((item) => item.id === assignmentId)?.results?.[0]?.reviewStatus).toBe("accepted");

      // Exercise the actual React routes and forms in a real browser. The API
      // lifecycle above creates only synthetic CI records; these sign-ins use
      // the same seeded identities and the browser's real httpOnly session cookie.
      await page.goto("/admin");
      await page.getByLabel("Admin email").fill(adminEmail);
      await page.locator("#admin-password").fill(adminPassword!);
      await page.getByRole("button", { name: "Sign In", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Clinic Admin Dashboard" })).toBeVisible();

      await page.goto("/therapist");
      await page.getByLabel("Clinic email").fill(therapistEmail);
      await page.locator("#therapist-password").fill(password);
      await page.getByRole("button", { name: "Sign In", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Therapist Dashboard" })).toBeVisible();
      await page.getByRole("button", { name: "Sessions", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Recent Sessions" })).toBeVisible();
      await expect(page.getByText(new RegExp(`Lifecycle Child ${suffix} · ${gameName}`))).toBeVisible();

      await page.goto("/family");
      await page.getByLabel("Phone number").fill(parentPhone);
      await page.locator("#family-password").fill(password);
      await page.getByRole("button", { name: "Sign In", exact: true }).click();
      await expect(page.getByRole("heading", { name: new RegExp(`Lifecycle Child ${suffix} · Activities`) })).toBeVisible();
      await page.getByRole("button", { name: "Completed", exact: true }).click();
      await expect(page.getByText(gameName!, { exact: true })).toBeVisible();
    } finally {
      await Promise.all([admin.dispose(), therapist.dispose(), parent.dispose()]);
    }
  });
});
