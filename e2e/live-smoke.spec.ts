import { expect, test, type Page } from "@playwright/test";

const therapistEmail = process.env.PLAYWRIGHT_THERAPIST_EMAIL;
const therapistPassword = process.env.PLAYWRIGHT_THERAPIST_PASSWORD;
const familyPhone = process.env.PLAYWRIGHT_FAMILY_PHONE;
const familyPassword = process.env.PLAYWRIGHT_FAMILY_PASSWORD;

// Authentication writes last-sign-in and audit metadata. It is permitted only
// against a separately provisioned synthetic-data environment, never production.
const isolatedAuthEnabled = process.env.PLAYWRIGHT_AUTH_ENV === "isolated-test";

function collectBrowserFailures(page: Page) {
  const failures: string[] = [];
  let expectedSessionRestore401s = 0;

  page.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
  // Session restoration deliberately returns 401 for signed-out visitors on
  // role-specific routes. Track that exact endpoint so its browser-generated
  // console message is not mistaken for an application failure.
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.status() === 401 && url.pathname === "/api/auth/me") {
      expectedSessionRestore401s += 1;
    }
    if (response.status() >= 500) {
      failures.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    const isExpectedUnauthorizedResource =
      expectedSessionRestore401s > 0 &&
      /Failed to load resource: the server responded with a status of 401 \(Unauthorized\)/.test(text);
    if (isExpectedUnauthorizedResource) {
      expectedSessionRestore401s -= 1;
      return;
    }
    failures.push(`console: ${text}`);
  });
  return failures;
}

async function assertIsolatedAuthTarget(page: Page) {
  const hostname = new URL(page.url()).hostname.toLowerCase();
  expect(hostname, "Authenticated Playwright tests must never log into the production site")
    .not.toMatch(/(^|\\.)playground-life\\.com$/);
  expect(isolatedAuthEnabled, "Set PLAYWRIGHT_AUTH_ENV=isolated-test only for the isolated synthetic-data environment")
    .toBe(true);
}

async function assertHealthyLayout(page: Page) {
  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    brokenImages: [...document.images]
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.currentSrc || image.src),
  }));
  expect(layout.documentWidth, "Page has horizontal overflow")
    .toBeLessThanOrEqual(layout.viewportWidth + 1);
  expect(layout.brokenImages, "Page contains broken images").toEqual([]);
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

test.describe("Deployed application public smoke checks", () => {
  for (const route of ["/", "/therapist", "/family"]) {
    test(`public route ${route} renders cleanly`, async ({ page }, testInfo) => {
      const failures = collectBrowserFailures(page);
      // Public-shell checks do not need the API. Intercept the health probe so
      // this test remains deterministic and does not require a database/API.
      await page.route("**/api/health", (request) => request.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, database: "test-mocked" }),
      }));
      // Role-specific entry routes attempt session restoration on load. Return
      // the API's normal unauthenticated response so the sign-in screen renders
      // without requiring an API server or creating a fake authenticated user.
      await page.route("**/api/auth/me", (request) => request.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Authentication required" }),
      }));
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });

      expect(response, `No HTML response for ${route}`).not.toBeNull();
      expect(response!.status()).toBeLessThan(400);
      await expect(page.locator("#root")).toBeVisible();
      await expect(page.locator("body")).not.toBeEmpty();
      await page.locator("body").evaluate((body) => body.scrollHeight);
      await assertHealthyLayout(page);
      await page.screenshot({
        path: testInfo.outputPath(`public-${route === "/" ? "home" : route.slice(1)}.png`),
        fullPage: true,
      });

      expect(failures, `Browser/server failures on ${route}`).toEqual([]);
    });
  }
});

test.describe("Isolated synthetic therapist account", () => {
  test.skip(
    !isolatedAuthEnabled || !therapistEmail || !therapistPassword,
    "Therapist authentication requires isolated-test mode and dedicated synthetic credentials.",
  );

  test("signs in and renders the therapist workspace", async ({ page }, testInfo) => {
    const failures = collectBrowserFailures(page);
    await page.goto("/therapist", { waitUntil: "domcontentloaded" });
    await assertIsolatedAuthTarget(page);
    await page.getByLabel(/clinic email/i).fill(therapistEmail!);
    await page.getByLabel(/^password$/i).fill(therapistPassword!);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page.getByText(/therapist dashboard/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.locator("nav").first()).toBeVisible();
    await expect.poll(() => authenticatedRole(page)).toEqual({ status: 200, role: "therapist" });
    await assertHealthyLayout(page);
    await page.screenshot({ path: testInfo.outputPath("therapist-workspace.png"), fullPage: true });

    expect(failures, "Therapist browser/server failures").toEqual([]);
  });
});

test.describe("Isolated synthetic family account", () => {
  test.skip(
    !isolatedAuthEnabled || !familyPhone || !familyPassword,
    "Family authentication requires isolated-test mode and dedicated synthetic credentials.",
  );

  test("signs in and renders the family workspace without starting or completing a game", async ({ page }, testInfo) => {
    const failures = collectBrowserFailures(page);
    await page.goto("/family", { waitUntil: "domcontentloaded" });
    await assertIsolatedAuthTarget(page);
    await page.getByLabel(/phone number/i).fill(familyPhone!);
    await page.getByLabel(/^password$/i).fill(familyPassword!);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect.poll(() => authenticatedRole(page)).toEqual({ status: 200, role: "parent" });
    await expect(page.locator("#root")).toBeVisible();
    await assertHealthyLayout(page);
    await page.screenshot({ path: testInfo.outputPath("family-workspace.png"), fullPage: true });

    expect(failures, "Family browser/server failures").toEqual([]);
  });
});
