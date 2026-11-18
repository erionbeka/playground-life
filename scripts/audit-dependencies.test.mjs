import assert from "node:assert/strict";
import test from "node:test";
import { evaluateAuditReport } from "./audit-dependencies.mjs";

const advisory = {
  source: 12345,
  name: "picomatch",
  dependency: "picomatch",
  title: "picomatch vulnerable to ReDoS through single-branch repeated extglobs",
  url: "https://github.com/advisories/GHSA-fc5q-39xc-vjpf",
  severity: "high",
};

function report(vulnerabilities) {
  return {
    vulnerabilities,
    metadata: { vulnerabilities: { total: 20, high: 20, moderate: 0, low: 0, info: 0 } },
  };
}

function lockfile(dev = true, viteDev = true) {
  return {
    packages: {
      "node_modules/picomatch": { version: "4.0.7", dev },
      "node_modules/vite/node_modules/picomatch": { version: "4.0.7", dev },
      "node_modules/vite": { version: "6.4.5", dev: viteDev },
      "node_modules/tinyglobby": { version: "0.2.14", dev: true },
    },
  };
}

function picomatchFinding(nodes = ["node_modules/picomatch", "node_modules/vite/node_modules/picomatch"]) {
  return {
    severity: "high",
    isDirect: false,
    via: [advisory],
    nodes,
  };
}

test("allows a clean audit report", () => {
  assert.equal(evaluateAuditReport(report({}), lockfile()).allowed, true);
});

test("allows the exact high-severity picomatch advisory when every copy is dev-only", () => {
  const decision = evaluateAuditReport(
    report({ picomatch: picomatchFinding() }),
    lockfile(),
  );
  assert.equal(decision.allowed, true);
  assert.match(decision.reason, /development-only/);
});

test("allows transitive package findings only when they trace exclusively to picomatch", () => {
  const decision = evaluateAuditReport(
    report({
      picomatch: picomatchFinding(),
      vite: {
        severity: "high",
        isDirect: false,
        via: ["picomatch"],
        nodes: ["node_modules/vite"],
      },
    }),
    lockfile(),
  );
  assert.equal(decision.allowed, true);
  assert.match(decision.reason, /all 2 npm audit finding/);
});

test("allows a direct development dependency when its locked path is dev-only", () => {
  const decision = evaluateAuditReport(
    report({
      picomatch: picomatchFinding(),
      "@tailwindcss/typography": {
        severity: "high",
        isDirect: true,
        via: ["tailwindcss"],
        nodes: ["node_modules/@tailwindcss/typography"],
      },
      tailwindcss: {
        severity: "high",
        isDirect: true,
        via: ["picomatch"],
        nodes: ["node_modules/tailwindcss"],
      },
    }),
    {
      packages: {
        ...lockfile().packages,
        "node_modules/@tailwindcss/typography": { version: "0.5.20", dev: true },
        "node_modules/tailwindcss": { version: "3.4.19", dev: true },
      },
    },
  );
  assert.equal(decision.allowed, true);
});

test("rejects a direct dependency finding when its locked path is production", () => {
  const decision = evaluateAuditReport(
    report({
      picomatch: picomatchFinding(),
      "production-package": {
        severity: "high",
        isDirect: true,
        via: ["picomatch"],
        nodes: ["node_modules/production-package"],
      },
    }),
    {
      packages: {
        ...lockfile().packages,
        "node_modules/production-package": { version: "1.0.0", dev: false },
      },
    },
  );
  assert.equal(decision.allowed, false);
});

test("rejects any additional unrelated vulnerable package", () => {
  const decision = evaluateAuditReport(
    report({
      picomatch: picomatchFinding(),
      "another-package": {
        severity: "high",
        isDirect: false,
        via: [{ ...advisory, url: "https://example.invalid/other-advisory" }],
        nodes: ["node_modules/vite"],
      },
    }),
    lockfile(),
  );
  assert.equal(decision.allowed, false);
});

test("rejects a different picomatch advisory", () => {
  const finding = picomatchFinding();
  finding.via = [{ ...advisory, url: "https://example.invalid/advisory" }];
  assert.equal(
    evaluateAuditReport(report({ picomatch: finding }), lockfile()).allowed,
    false,
  );
});

test("rejects picomatch if any installed copy is not development-only", () => {
  assert.equal(
    evaluateAuditReport(report({ picomatch: picomatchFinding() }), lockfile(false)).allowed,
    false,
  );
});

test("rejects an affected package path that is missing from the lockfile", () => {
  const finding = picomatchFinding(["node_modules/not-in-lockfile"]);
  assert.equal(
    evaluateAuditReport(report({ picomatch: finding }), lockfile()).allowed,
    false,
  );
});

test("rejects an affected package path that is not development-only", () => {
  const decision = evaluateAuditReport(
    report({
      picomatch: picomatchFinding(),
      vite: {
        severity: "high",
        isDirect: false,
        via: ["picomatch"],
        nodes: ["node_modules/vite"],
      },
    }),
    lockfile(true, false),
  );
  assert.equal(decision.allowed, false);
});
