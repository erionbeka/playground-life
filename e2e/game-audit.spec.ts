import { expect, test, Page } from "@playwright/test";

const GAMES = [
  "Sandy Shapes",
  "Match Animals",
  "Colors Sequence",
  "Sort Wet vs Dry",
  "Action Words: Move & Copy",
  "Make a Face",
  "First Words",
  "Trace Lines",
  "Intraverbals: Fill In",
  "Echoics: Sound Explorer",
  "Grammar: Sentence Builder",
];

async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak: () => undefined,
        cancel: () => undefined,
        pause: () => undefined,
        resume: () => undefined,
        getVoices: () => [],
        speaking: false,
        pending: false,
        paused: false,
      },
    });
  });
}

async function openLab(page: Page, gameName: string) {
  await stubSpeech(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/dev/lab");
  await expect(page.getByTestId("game-lab")).toBeVisible();
  const chooser = page.getByLabel("Choose a game");
  const option = chooser.locator("option").filter({ hasText: gameName });
  await expect(option, `game catalogue entry: ${gameName}`).toHaveCount(1);
  const gameId = await option.getAttribute("value");
  expect(gameId, `game id for ${gameName}`).toBeTruthy();
  await chooser.selectOption(gameId!);
  await expect(page.locator("[data-lab-game]")).toHaveAttribute("data-lab-game", gameId!);
  return errors;
}

test("renders representative active games without page errors", async ({ page }) => {
  for (const gameId of GAMES) {
    const errors = await openLab(page, gameId);
    await expect(page.locator("main")).toBeVisible();
    await page.screenshot({ path: `test-results/audit/${gameId}.png`, fullPage: true });
    expect(errors, `${gameId} page errors`).toEqual([]);
  }
});

test("matching pairs complete and expose pair ids", async ({ page }) => {
  await openLab(page, "Match Animals");
  for (const pairId of [0, 1, 2, 3]) {
    const cards = page.locator(`[data-pair-id="${pairId}"]`);
    await cards.nth(0).click();
    await cards.nth(1).click();
    await page.waitForTimeout(700);
  }
  await expect(page.getByText(/completed: score/)).toBeVisible();
});

test("AAC and language engines complete from their own controls", async ({ page }) => {
  await openLab(page, "Echoics: Sound Explorer");
  await page.getByTestId("echoic-choice-0").click();
  await page.getByTestId("echoic-listen-only").click();
  await page.getByTestId("echoic-finish").click();
  await expect(page.getByText(/completed: score/)).toBeVisible();

  await openLab(page, "Conversation Starter");
  for (let round = 0; round < 4; round += 1) {
    await page.locator('[data-testid^="comment-option-"]').first().click();
    await page.waitForTimeout(1500);
  }
  await expect(page.getByText(/completed: score/)).toBeVisible();

  await openLab(page, "Grammar: Sentence Builder");
  const sentenceEngine = page.getByTestId("sentence-builder-engine");
  const sentenceProgress = sentenceEngine.locator("p").filter({ hasText: /^Step \d+ of \d+$/ });
  for (let round = 0; round < 3; round += 1) {
    await expect(sentenceProgress).toHaveText(`Step ${round + 1} of 3`);
    const sentenceOptions = sentenceEngine.getByTestId("sentence-options");
    const correctAnswer = await sentenceOptions.getAttribute("data-correct-answer");
    expect(correctAnswer, "sentence frame exposes its authored correct answer").toBeTruthy();
    await sentenceEngine.getByTestId(`sentence-option-${correctAnswer}`).click();
    // Feedback is deliberately transient. The durable contract is progression to
    // the next authored frame (or the completion result), not feedback disappearing.
    if (round < 2) {
      await expect(sentenceProgress).toHaveText(`Step ${round + 2} of 3`, { timeout: 5_000 });
    }
  }
  await expect(page.getByText(/completed: score/)).toBeVisible({ timeout: 10_000 });
});

test("receptive direction and intraverbal engines complete", async ({ page }) => {
  await openLab(page, "Action Words: Move & Copy");
  const listenEngine = page.getByTestId("listen-engine");
  // RoundProgress reports the direction number; this label reports the step within that direction.
  const listenProgress = listenEngine.locator("p.text-xs.font-black").filter({ hasText: /^Step \d+ of \d+$/ });
  const listenInstruction = listenEngine.locator("p.font-display");
  for (let action = 0; action < 10; action += 1) {
    if (await page.getByText(/completed: score/).isVisible().catch(() => false)) break;
    const instruction = await listenInstruction.innerText();
    const stepText = await listenProgress.innerText();
    const stepIndex = Number(stepText.match(/Step (\d+) of/)?.[1] || 1) - 1;
    // "Touch the cup, then the shoe" maps to ["cup", "shoe"].
    const targets = instruction.replace(/^Touch the\s+/i, "").split(/,\s*then\s+the\s+/i);
    const expected = targets[stepIndex]?.trim();
    expect(expected, `expected target for "${instruction}" at ${stepText}`).toBeTruthy();

    await listenEngine.getByRole("button", { name: `Choose ${expected}` }).click();

    // The feedback is only displayed for 700–1000ms. Assert the durable state
    // transition instead: a new step, a new direction, or game completion.
    await expect.poll(async () => {
      if (await page.getByText(/completed: score/).isVisible().catch(() => false)) return "completed";
      const [nextInstruction, nextProgress] = await Promise.all([
        listenInstruction.textContent().catch(() => null),
        listenProgress.textContent().catch(() => null),
      ]);
      return nextInstruction !== instruction || nextProgress !== stepText ? "advanced" : "waiting";
    }, { timeout: 5_000 }).not.toBe("waiting");
  }
  await expect(page.getByText(/completed: score/)).toBeVisible({ timeout: 5_000 });

  await openLab(page, "Intraverbals: Fill In");
  for (let round = 0; round < 4; round += 1) {
    const options = page.getByTestId("intraverbal-options");
    const answer = await options.getAttribute("data-correct-answer");
    expect(answer, "intraverbal prompt exposes its authored expected choice").toBeTruthy();
    await page.getByTestId(`intraverbal-option-${answer}`).click();
    if (round < 3) await expect(options).not.toHaveAttribute("data-correct-answer", answer!, { timeout: 5_000 });
  }
  await expect(page.getByText(/completed: score/)).toBeVisible({ timeout: 5_000 });
});

test("archived AAC prototypes are not offered as active games", async ({ page }) => {
  await stubSpeech(page);
  await page.goto("/dev/lab");
  await expect(page.getByTestId("game-lab")).toBeVisible();
  const options = await page.getByLabel("Choose a game").locator("option").allTextContents();
  expect(options.some((label) => label.includes("AAC: Symbol Selection"))).toBe(false);
  expect(options.some((label) => label.includes("AAC: Scanning Choice"))).toBe(false);
});

test("mobile layout keeps the lab usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLab(page, "Match Animals");
  await expect(page.getByLabel("Choose a game")).toBeVisible();
  await expect(page.locator("main")).toBeVisible();
  await page.screenshot({ path: "test-results/audit/mobile-game-236.png", fullPage: true });
});
