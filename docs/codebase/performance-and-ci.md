# Performance and CI Findings

**Last inspected:** 2026-11-29  
**Status:** Baseline observations; optimization work is incremental and must be measured.

## 1. Current CI workflow

Workflow: `.github/workflows/production-readiness.yml`  
Job: `verify`  
Runner: `ubuntu-24.04`  
Job timeout: 25 minutes  
Database service: PostgreSQL 18

The current job runs these steps sequentially:

1. Checkout.
2. Set up Node 22 and npm cache.
3. `npm ci`.
4. `npm audit --audit-level=high`.
5. `npm run lint`.
6. `npm test`.
7. `npm run typecheck:server`.
8. `npm run build`.
9. Install Playwright Chromium and OS dependencies.
10. Start Vite and run the visual smoke script.

Because all stages share one 25-minute job, time spent on dependency installation, lint, tests, build, and browser setup accumulates against the same timeout. The workflow has no independent parallel jobs at this baseline.

## 2. Observed PR #57 test stall

PR: [#57 — Make clinic session assignment saves reliable](https://github.com/erionbeka/playground-life/pull/57)

The first workflow attempt was cancelled after the test step ran for approximately 24 minutes. Its log showed normal test completions through approximately 19:49:45 UTC, then no further test progress before cancellation at approximately 20:13 UTC. This was not evidence that every test was intrinsically slow; it was a process that stopped making observable progress.

### Root cause found in the component

The clinic-session UI initially selects multiplayer mode. The component derived:

- `multiplayerGames` with `catalog.filter(...)`, producing a new array on each render.
- `availableGames` from that newly created array.
- A `useEffect` dependent on `availableGames`, which called `setSelectedGames` with a newly filtered array on every run.

Even when the selected-game contents did not change, the array identity changed. That could repeatedly trigger renders and the effect again.

The first correction stabilized the mocked catalog in the new test. Further inspection found that the component itself still generated a fresh filtered multiplayer array on every render, so the fixture correction alone was insufficient.

### Component correction pushed to PR #57

At commit `4d4ada909f193d3e2aed201e1455679226dc6a9e`:

- Memoize `multiplayerGames` by the catalogue reference.
- Memoize `availableGames` by mode and catalogue-derived dependencies.
- In the selection-cleanup effect, return the existing state reference when no selected game needs removal.

This retains the intended behaviour when changing between solo and multiplayer modes while avoiding no-op state updates. The existing clinic-session UI tests render the default multiplayer mode and exercise selection and save behaviour.

**Validation status after the first component fix:** workflow run [46306870772](https://github.com/erionbeka/playground-life/actions/runs/46306870772) completed the Vitest suite in **96.21 seconds**. It discovered 111 test files and ran 941 tests: 939 passed and 2 failed in the new clinic-session test file. This confirms the suite no longer stalled for 24 minutes, but it does not yet validate the feature.

The two failures had one shared cause: the test replaced the entire `@/lib/customCatalog` module with a mock exposing only `useCatalog`, while `src/lib/skills.ts` also imports `getCatalogGameById`. The resulting missing-export exception occurred before `createAssignments` could be called. The fixture/mock was then corrected in PR #57 commit `23ca3c579ae27c33f4af47d4763096f8f921cf4e` by adding the missing lookup export and the fixture's `skills` data. A fresh run for that commit is required.

Do not treat the earlier cancelled run or a still-running job as a pass.

## 3. Repository hygiene finding

The main-branch tree inspected on 2026-11-29 contained approximately 3,111 tracked entries under `.npm-cache/`, totalling approximately 78.95 MB of file content.

This is an npm cache directory, not application source. It is a candidate for removal from version control and addition to `.gitignore`, after confirming no project script or build depends on it. Removing it should reduce repository checkout/tree overhead, but it is not established as the cause of the Vitest stall and should not be represented as a test-runtime optimization.

Other backup-suffixed files exist in the source tree. They should be inventoried separately before removal; some may be useful recovery references. Never delete backups or generated assets solely because their names look untidy.

## 4. Safe optimization sequence

1. Reproduce and fix correctness bugs that prevent the test process from completing.
2. Record per-step CI durations from successful runs.
3. Identify slow individual test files and distinguish CPU-heavy tests, filesystem work, database integration, open handles, and render loops.
4. Optimize expensive fixtures/setup and eliminate repeated work without weakening assertions.
5. Consider splitting lint, tests, type-check, build, and visual smoke into separate jobs only after measuring runner concurrency and duplicated dependency-install cost.
6. Consider Vitest pool/worker settings only with before/after timing and stability comparisons.
7. Remove tracked cache/build/backup clutter in a dedicated, reviewable repository-hygiene change.
8. Preserve full security audit, authorization, validation, migration, persistence, and clinical-evidence coverage.

## 5. Performance change acceptance

Every performance change should record:

- Baseline and new elapsed time, where available.
- Exact command and environment used.
- Test count and test files included.
- Any change to concurrency, workers, fixtures, or CI job topology.
- Whether assertions or coverage changed (expected answer: no, unless separately justified and approved).
- Evidence that data isolation, authorization, persistence, and failure-path behaviour remain intact.

A faster run is not an improvement if it skips required checks, hides failures, weakens security, or makes test results nondeterministic.

## 6. Change log

| Date | Change |
|---|---|
| 2026-11-29 | Recorded the sequential 25-minute CI job, PR #57 render-loop investigation, component correction awaiting CI validation, and tracked npm-cache cleanup candidate. |
