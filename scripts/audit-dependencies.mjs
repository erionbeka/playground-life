import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ADVISORY_URL = "https://github.com/advisories/GHSA-fc5q-39xc-vjpf";
const ADVISORY_TITLE = "picomatch vulnerable to ReDoS through single-branch repeated extglobs";

export function evaluateAuditReport(report, lockfile) {
  if (!report || report.error || !report.vulnerabilities || !report.metadata?.vulnerabilities) {
    return { allowed: false, reason: "npm audit did not return a complete vulnerability report." };
  }

  const entries = Object.entries(report.vulnerabilities);
  if (entries.length === 0) {
    return { allowed: true, reason: "No dependency vulnerabilities found." };
  }

  if (entries.length !== 1 || entries[0][0] !== "picomatch") {
    return { allowed: false, reason: "Unexpected dependency vulnerabilities were reported." };
  }

  const vulnerability = entries[0][1];
  const advisoryMatches =
    vulnerability.severity === "high" &&
    vulnerability.isDirect === false &&
    Array.isArray(vulnerability.via) &&
    vulnerability.via.length === 1 &&
    typeof vulnerability.via[0] === "object" &&
    vulnerability.via[0].url === ADVISORY_URL &&
    vulnerability.via[0].title === ADVISORY_TITLE;

  if (!advisoryMatches) {
    return { allowed: false, reason: "The picomatch finding does not exactly match the documented temporary exception." };
  }

  const packages = lockfile?.packages;
  if (!packages || typeof packages !== "object") {
    return { allowed: false, reason: "package-lock.json has no valid packages map." };
  }

  const installedCopies = Object.entries(packages).filter(([path]) =>
    path === "node_modules/picomatch" || path.endsWith("/node_modules/picomatch")
  );

  if (installedCopies.length === 0 || installedCopies.some(([, entry]) => entry.dev !== true)) {
    return { allowed: false, reason: "A picomatch copy is missing from the lockfile or is not development-only." };
  }

  const reportedNodes = Array.isArray(vulnerability.nodes) ? vulnerability.nodes : [];
  if (
    reportedNodes.length === 0 ||
    reportedNodes.some((path) => !packages[path] || packages[path].dev !== true)
  ) {
    return { allowed: false, reason: "npm audit reported a picomatch path that is not confirmed development-only." };
  }

  return {
    allowed: true,
    reason: `Temporary exception for GHSA-fc5q-39xc-vjpf: ${installedCopies.length} locked picomatch copy/copies are development-only. No patched release is currently listed by the advisory; remove this exception as soon as an upstream fix is available.`,
  };
}

function main() {
  const result = spawnSync("npm", ["audit", "--json"], {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });

  if (result.error || result.status === null || (result.status !== 0 && result.status !== 1)) {
    console.error("Dependency audit could not complete.", result.error ?? result.stderr);
    process.exitCode = 1;
    return;
  }

  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    console.error("Dependency audit returned invalid JSON.", result.stderr);
    process.exitCode = 1;
    return;
  }

  const lockfile = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const decision = evaluateAuditReport(report, lockfile);

  if (!decision.allowed || (result.status === 1 && Object.keys(report.vulnerabilities ?? {}).length === 0)) {
    console.error(`Dependency audit failed: ${decision.reason}`);
    process.exitCode = 1;
    return;
  }

  if (Object.keys(report.vulnerabilities).length === 0) {
    console.log("Dependency audit passed: no vulnerabilities found.");
    return;
  }

  console.warn(`DEPENDENCY AUDIT EXCEPTION: ${decision.reason}`);
  console.warn("This is a documented CI exception, not a remediation of the upstream vulnerability.");
}

if (process.argv[1]?.endsWith("audit-dependencies.mjs")) {
  main();
}
