import { expect, test, type Page } from "@playwright/test";

const baseUrl = process.env.PLAYWRIGHT_BASE_URL || "https://playground-life.com";
const therapistEmail = process.env.PLAYWRIGHT_THERAPIST_EMAIL;
const therapistPassword = process.env.PLAYWRIGHT_THERAPIST_PASSWORD;
const familyPhone = process.env.PLAYWRIGHT_FAMILY_PHONE;
const familyPassword = process.env.PLAYWRIGHT_FAMILY_PASSWORD;

type BrowserFailure = { kind: string; message: string; url?: string };

function monitor(page: Page) {
  const failures: BrowserFailure[] = [];
  page.on("pageerror", error => failures.push({ kind: "pageerror", message: error.message, url: page.url() }));
  page.on("console", message => {
    if (message.type() === "error") failures.push({ kind: "console", message: message.text(), url: page.url() });
  });
  page.on("response", response => {
    if (response.status() >= 500) failures.push({ kind: "http-5xx", message: `${response.status()} ${response.url()}`, url: response.url() });
  });
  page.on("requestfailed", request => {
    failures.push({ kind: "request-failed", message: `${request.failure()?.errorText || "request failed"} ${request.url()}`, url: request.url() });
  });
  return failures;
}

async function inspectPage(page: Page, label: string, testInfo: { outputPath: (name: string) => string }) {
  const layout = await page.evaluate(() => ({
    viewport: { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
    documentWidth: document.documentElement.scrollWidth,
    documentHeight: document.documentElement.scrollHeight,
    title: document.title,
    bodyTextLength: document.body.innerText.trim().length,
    brokenImages: [...document.images].filter(image => image.complete && image.naturalWidth === 0).map(image => image.currentSrc || image.src),
    visibleButtonsWithoutName: [...document.querySelectorAll("button")].filter(button => {
      const style = getComputedStyle(button);
      const visible = style.visibility !== "hidden" && style.display !== "none" && button.getBoundingClientRect().width > 0;
      return visible && !((button.innerText || "").trim() || button.getAttribute("aria-label") || button.getAttribute("title"));
    }).length,
  }));
  expect(layout.bodyTextLength, `${label}: empty page body`).toBeGreaterThan(0);
  expect(layout.documentWidth, `${label}: horizontal overflow`).toBeLessThanOrEqual(layout.viewport.width + 1);
  expect(layout.brokenImages, `${label}: broken images`).toEqual([]);
  expect(layout.visibleButtonsWithoutName, `${label}: visible buttons need accessible names`).toBe(0);
  await page.screenshot({ path: testInfo.outputPath(`${label}.png`), fullPage: true });
  return layout;
}

async function assertRole(page: Page, role: "therapist" | "parent") {
  await expect.poll(async () => page.evaluate(async () => {
    const response = await fetch("/api/auth/me", { credentials: "include", headers: { Accept: "application/json" } });
    const body = await response.json().catch(() => ({}));
    return { status: response.status, role: body?.user?.role ?? null };
  }), { timeout: 20_000 }).toEqual({ status: 200, role });
}

test.describe("REAL production website — public experience", () => {
  for (const route of ["/", "/therapist", "/family"]) {
    test(`loads ${route} from the real website without API interception`, async ({ page }, testInfo) => {
      const failures = monitor(page);
      const response = await page.goto(new URL(route, baseUrl).toString(), { waitUntil: "networkidle", timeout: 60_000 });
      expect(response, `No document response for ${route}`).not.toBeNull();
      expect(response!.status()).toBeLessThan(400);
      await expect(page.locator("#root")).toBeVisible();
      await inspectPage(page, `public-${route === "/" ? "home" : route.slice(1)}`, testInfo);
      expect(failures, `Browser/network failures on ${route}`).toEqual([]);
    });
  }
});

test.describe("REAL production authentication — dedicated QA identities", () => {
  test("therapist can sign in and load the real therapist workspace", async ({ page }, testInfo) => {
    test.skip(!therapistEmail || !therapistPassword, "Configure dedicated synthetic therapist credentials as GitHub Actions secrets.");
    const failures = monitor(page);
    await page.goto(new URL("/therapist", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.getByLabel(/clinic email/i).fill(therapistEmail!);
    await page.getByLabel(/^password$/i).fill(therapistPassword!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await assertRole(page, "therapist");
    await expect(page.locator("#root")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/internal server error|something went wrong/i);
    await inspectPage(page, "authenticated-therapist", testInfo);
    expect(failures, "Therapist browser/network errors").toEqual([]);
  });

  test("family can sign in and load the real family workspace", async ({ page }, testInfo) => {
    test.skip(!familyPhone || !familyPassword, "Configure dedicated synthetic family credentials as GitHub Actions secrets.");
    const failures = monitor(page);
    await page.goto(new URL("/family", baseUrl).toString(), { waitUntil: "domcontentloaded" });
    await page.getByLabel(/phone number/i).fill(familyPhone!);
    await page.getByLabel(/^password$/i).fill(familyPassword!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await assertRole(page, "parent");
    await expect(page.locator("#root")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/internal server error|something went wrong/i);
    await inspectPage(page, "authenticated-family", testInfo);
    expect(failures, "Family browser/network errors").toEqual([]);
  });
});
