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

function lockfile(dev = true) {
  return {
    packages: {
      "node_modules/picomatch": { version: "4.0.7", dev },
      "node_modules/vite/node_modules/picomatch": { version: "4.0.7", dev },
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

test("allows only the exact high-severity picomatch advisory when every copy is dev-only", () => {
  const decision = evaluateAuditReport(
    report({ picomatch: picomatchFinding() }),
    lockfile(),
  );
  assert.equal(decision.allowed, true);
  assert.match(decision.reason, /development-only/);
});

test("rejects any additional vulnerable package", () => {
  const decision = evaluateAuditReport(
    report({
      picomatch: picomatchFinding(),
      "another-package": { severity: "high", via: [] },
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

test("rejects audit paths that are missing from the lockfile", () => {
  const finding = picomatchFinding(["node_modules/not-in-lockfile"]);
  assert.equal(
    evaluateAuditReport(report({ picomatch: finding }), lockfile()).allowed,
    false,
  );
});
