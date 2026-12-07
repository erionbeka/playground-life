import { expect, test, type Page } from "@playwright/test";

const therapistEmail = process.env.PLAYWRIGHT_THERAPIST_EMAIL;
const therapistPassword = process.env.PLAYWRIGHT_THERAPIST_PASSWORD;
const familyPhone = process.env.PLAYWRIGHT_FAMILY_PHONE;
const familyPassword = process.env.PLAYWRIGHT_FAMILY_PASSWORD;

function collectBrowserFailures(page: Page) {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console: ${message.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 500) {
      failures.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  return failures;
}

async function authenticatedRole(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch("/api/auth/me", {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    const body = await response.json().catch(() => ({}));
    return { status: response.status, role: body?.user?.role ?? null };
  });
}

test.describe("Live application smoke checks", () => {
  for (const route of ["/", "/therapist", "/family"]) {
    test(`public route ${route} renders without server or browser errors`, async ({ page }, testInfo) => {
      const failures = collectBrowserFailures(page);
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });

      expect(response, `No HTML response for ${route}`).not.toBeNull();
      expect(response!.status()).toBeLessThan(400);
      await expect(page.locator("#root")).toBeVisible();
      await expect(page.locator("body")).not.toBeEmpty();
      await page.screenshot({ path: testInfo.outputPath(`public-${route === "/" ? "home" : route.slice(1)}.png`), fullPage: true });

      expect(failures, `Failures on ${route}`).toEqual([]);
    });
  }
});

test.describe("Therapist account smoke check", () => {
  test.skip(!therapistEmail || !therapistPassword,
    "Set PLAYWRIGHT_THERAPIST_EMAIL and PLAYWRIGHT_THERAPIST_PASSWORD to enable this test.");

  test("authenticates and loads the therapist workspace without changing records", async ({ page }, testInfo) => {
    const failures = collectBrowserFailures(page);
    await page.goto("/therapist", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/clinic email/i).fill(therapistEmail!);
    await page.getByLabel(/^password$/i).fill(therapistPassword!);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page.getByText(/therapist dashboard/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("nav").first()).toBeVisible();
    await expect.poll(() => authenticatedRole(page)).toEqual({ status: 200, role: "therapist" });
    await page.screenshot({ path: testInfo.outputPath("therapist-workspace.png"), fullPage: true });

    expect(failures, "Therapist browser/server failures").toEqual([]);
  });
});

test.describe("Family account smoke check", () => {
  test.skip(!familyPhone || !familyPassword,
    "Set PLAYWRIGHT_FAMILY_PHONE and PLAYWRIGHT_FAMILY_PASSWORD to enable this test.");

  test("authenticates and loads the family workspace without completing activities", async ({ page }, testInfo) => {
    const failures = collectBrowserFailures(page);
    await page.goto("/family", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/phone number/i).fill(familyPhone!);
    await page.getByLabel(/^password$/i).fill(familyPassword!);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect.poll(() => authenticatedRole(page)).toEqual({ status: 200, role: "parent" });
    await expect(page.locator("#root")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("family-workspace.png"), fullPage: true });

    expect(failures, "Family browser/server failures").toEqual([]);
  });
});
