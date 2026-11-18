import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ADVISORY_URL = "https://github.com/advisories/GHSA-fc5q-39xc-vjpf";
const ADVISORY_TITLE = "picomatch vulnerable to ReDoS through single-branch repeated extglobs";

function isTargetAdvisory(advisory) {
  return Boolean(
    advisory &&
    typeof advisory === "object" &&
    advisory.url === ADVISORY_URL &&
    advisory.title === ADVISORY_TITLE &&
    advisory.severity === "high"
  );
}

function tracesOnlyToTargetAdvisory(name, vulnerabilities, visiting = new Set()) {
  if (name === "picomatch") {
    const root = vulnerabilities.picomatch;
    return Boolean(
      root &&
      Array.isArray(root.via) &&
      root.via.length === 1 &&
      isTargetAdvisory(root.via[0])
    );
  }

  if (visiting.has(name)) return false;
  const finding = vulnerabilities[name];
  if (!finding || !Array.isArray(finding.via) || finding.via.length === 0) return false;

  const nextVisiting = new Set(visiting);
  nextVisiting.add(name);

  return finding.via.every((item) => {
    if (typeof item === "string") {
      return tracesOnlyToTargetAdvisory(item, vulnerabilities, nextVisiting);
    }
    return isTargetAdvisory(item);
  });
}

export function evaluateAuditReport(report, lockfile) {
  if (!report || report.error || !report.vulnerabilities || !report.metadata?.vulnerabilities) {
    return { allowed: false, reason: "npm audit did not return a complete vulnerability report." };
  }

  const vulnerabilities = report.vulnerabilities;
  const entries = Object.entries(vulnerabilities);
  if (entries.length === 0) {
    return { allowed: true, reason: "No dependency vulnerabilities found." };
  }

  if (!Object.hasOwn(vulnerabilities, "picomatch")) {
    return { allowed: false, reason: "The expected picomatch advisory was not present." };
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

  for (const [name, finding] of entries) {
    if (finding.severity !== "high" || finding.isDirect !== false) {
      return { allowed: false, reason: `Unexpected severity or direct dependency status for ${name}.` };
    }

    if (!tracesOnlyToTargetAdvisory(name, vulnerabilities)) {
      return { allowed: false, reason: `The ${name} finding is not exclusively traceable to the documented picomatch advisory.` };
    }

    const nodes = Array.isArray(finding.nodes) ? finding.nodes : [];
    if (
      nodes.length === 0 ||
      nodes.some((path) => !packages[path] || packages[path].dev !== true)
    ) {
      return { allowed: false, reason: `The ${name} finding includes a path not confirmed development-only.` };
    }
  }

  return {
    allowed: true,
    reason: `Temporary exception for GHSA-fc5q-39xc-vjpf: all ${entries.length} npm audit finding(s) trace exclusively to this advisory, and all affected paths plus all ${installedCopies.length} locked picomatch copies are development-only. Remove this exception as soon as an upstream fix is available.`,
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
    const failedName = decision.reason.match(/for ([^.]*)\\.$|The ([^ ]+) finding|The ([^ ]+) finding/)?.slice(1).find(Boolean);
    const details = failedName ? { [failedName]: report.vulnerabilities?.[failedName] } : report.vulnerabilities;
    console.error("Relevant npm audit finding details:", JSON.stringify(details, null, 2));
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
