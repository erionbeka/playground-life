import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("vendored picomatch ReDoS safeguards", () => {
  it("completes known repeated-extglob adversarial cases without blocking the event loop", () => {
    const script = `
      const picomatch = require("picomatch");
      const cases = [
        ["+(*)", "a".repeat(30) + "!"],
        ["+(*a)", "a".repeat(30) + "!"],
        ["+(a*)", "a".repeat(30) + "!"],
        ["*(a*|b)", "a".repeat(30) + "!"],
        ["+(ab|abab)", "ab".repeat(40) + "c"]
      ];
      for (const [pattern, input] of cases) {
        picomatch.isMatch(input, pattern);
      }
    `;

    const result = spawnSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      timeout: 1500,
    });

    expect((result.error as NodeJS.ErrnoException | undefined)?.code).not.toBe("ETIMEDOUT");
    expect(result.status, result.stderr || result.stdout).toBe(0);
  });

  it("preserves ordinary extglob and glob matching", () => {
    const script = `
      const assert = require("node:assert/strict");
      const picomatch = require("picomatch");
      assert.equal(picomatch.isMatch("js", "+(js|jsx)"), true);
      assert.equal(picomatch.isMatch("jsx", "+(js|jsx)"), true);
      assert.equal(picomatch.isMatch("barbar", "+(foo|bar)"), true);
      assert.equal(picomatch.isMatch("src/app/main.js", "**/*.js"), true);
    `;

    const result = spawnSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      timeout: 1500,
    });

    expect((result.error as NodeJS.ErrnoException | undefined)?.code).not.toBe("ETIMEDOUT");
    expect(result.status, result.stderr || result.stdout).toBe(0);
  });
});
