# Performance and CI Findings

**Last inspected:** 2026-11-29  
**Status:** CI timing baseline measured; optimization is incremental and must be measured.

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

All stages share one 25-minute job. The workflow has no independent parallel jobs at this baseline.

## 2. Successful CI timing baseline

Measured from successful PR #57 workflow run [46307216376](https://github.com/erionbeka/playground-life/actions/runs/46307216376), commit `23ca3c579ae27c33f4af47d4763096f8f921cf4e`.

- Overall job: **4m 07s** (20:33:55–20:38:02 UTC).
- Tests: **1m 28s** (Vitest reported 87.63s).
- Visual smoke: **1m 12s**.
- Playwright browser + OS dependency installation: **17s**.
- PostgreSQL container initialization: **27s**.
- Lint: **11s**.
- Web build: **9s**.
- npm ci: **8s**.
- API typecheck: **3s**.
- Dependency audit: **under 1s**.

Vitest reported **111 test files passed**. Its internal duration breakdown was:

| Phase | Duration |
|---|---:|
| Transform | 3.48s |
| Setup | 5.19s |
| Import | 16.48s |
| Tests | 22.93s |
| Environment | 32.18s |
| Total | 87.63s |

The environment setup and module import costs exceed the measured test-body time. This is useful profiling evidence, but it is not by itself a reason to reduce test isolation or change the worker pool. Any Vitest configuration change needs a repeatable before/after comparison and stability check.

### What currently consumes CI wall time

The two largest stages are the full Vitest suite (about 88s) and visual smoke (about 72s). The next largest fixed overhead is PostgreSQL service initialization (27s), followed by Playwright installation (17s). The 25-minute timeout is therefore not currently close to being reached on the successful optimized commit.

Do not increase parallelism or split jobs automatically: parallel jobs can duplicate dependency installation and database setup, increase runner consumption, and introduce new coordination points. Consider that only if later measurements show the wall-clock target justifies the complexity.

## 3. Observed PR #57 test stall and correction

PR: [#57 — Make clinic session assignment saves reliable](https://github.com/erionbeka/playground-life/pull/57)

The first workflow attempt was cancelled after the test step ran for approximately 24 minutes. Its log showed normal test completions through approximately 19:49:45 UTC, then no further test progress before cancellation at approximately 20:13 UTC. This was not evidence that every test was intrinsically slow; the test process had stopped making observable progress.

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

This retains the intended behaviour when changing between solo and multiplayer modes while avoiding no-op state updates.

The next run on commit `4d4ada9` completed Vitest in **96.21 seconds**, discovered 111 test files and ran 941 tests: 939 passed and 2 failed in the new clinic-session test file. This confirmed the suite no longer stalled for 24 minutes, but did not yet validate the feature.

The two failures shared one cause: the test replaced the entire `@/lib/customCatalog` module with a mock exposing only `useCatalog`, while `src/lib/skills.ts` also imports `getCatalogGameById`. The resulting missing-export exception occurred before `createAssignments` could be called. The fixture/mock was corrected in commit `23ca3c579ae27c33f4af47d4763096f8f921cf4e` by adding the missing lookup export and the fixture's `skills` data.

### Final validation

A fresh run for the corrected commit, [46307216376](https://github.com/erionbeka/playground-life/actions/runs/46307216376), completed successfully. All 111 test files passed and every workflow stage passed: dependency audit, lint, tests, API typecheck, web build, browser installation, and visual smoke. The full job completed in 4m 07s.

This is the verified baseline for future comparisons. The original cancelled run and intermediate run with two test failures are not passes.

## 4. Visual smoke test: measured investigation targets

The visual smoke stage currently takes about 72 seconds. Inspection of `scripts/visual-smoke.cjs` found repeated browser navigations using `waitUntil: "networkidle"`, plus fixed waits after therapist login and game start.

These waits were conservative for this mocked, local-only smoke environment. The current performance branch replaces them with explicit readiness conditions: login form, therapist dashboard, active game root, session navigation, and non-empty home content. Navigation now waits for DOM content rather than global network idleness, while each workflow waits for the UI element it actually needs. Fixed 1.2s and 0.8s sleeps were removed.

This is an optimization candidate, not yet a measured improvement. It preserves the existing desktop, mobile, family, review, screenshot, and engine assertions; the successful workflow run must confirm that all expected UI states still appear. If any readiness condition is unreliable, fix the condition rather than restoring arbitrary sleeps or weakening the assertion.

## 5. Repository hygiene finding

The main-branch tree inspected on 2026-11-29 contained **3,095 tracked entries** under `.npm-cache/`, totalling **78,657,792 bytes** (about 75 MiB / 78.7 MB decimal).

This is npm cache content, not application source. The current `.gitignore` does not ignore `.npm-cache/`. It is a strong repository-hygiene candidate for removal from version control and addition to `.gitignore`, after checking for references in scripts and developer setup instructions. Removing it should reduce checkout/tree overhead, but it is not established as the cause of the Vitest stall or a direct test-runtime optimization.

Other backup-suffixed files exist in the source tree. They should be inventoried separately before removal; some may be useful recovery references. Never delete backups or generated assets solely because their names look untidy.

## 6. Safe optimization sequence

1. Fix correctness bugs that prevent test processes from completing.
2. Record per-step CI durations from successful runs.
3. Investigate the 72-second visual smoke stage using explicit readiness waits while retaining all assertions.
4. Review the tracked npm cache and remove it only after confirming no setup dependency.
5. Profile slow test files and distinguish CPU-heavy tests, filesystem work, database integration, open handles, and render loops.
6. Optimize expensive fixtures/setup and eliminate repeated work without weakening assertions.
7. Consider splitting lint, tests, type-check, build, and visual smoke into separate jobs only if measurements justify duplicated install/setup overhead.
8. Consider Vitest pool/worker settings only with before/after timing and stability comparisons.
9. Preserve full security audit, authorization, validation, migration, persistence, and clinical-evidence coverage.

## 7. Performance change acceptance

Every performance change should record:

- Baseline and new elapsed time, where available.
- Exact command and environment used.
- Test count and test files included.
- Any change to concurrency, workers, fixtures, or CI job topology.
- Whether assertions or coverage changed (expected answer: no, unless separately justified and approved).
- Evidence that data isolation, authorization, persistence, and failure-path behaviour remain intact.

A faster run is not an improvement if it skips required checks, hides failures, weakens security, or makes test results nondeterministic.

## 8. Change log

| Date | Change |
|---|---|
| 2026-11-29 | Recorded successful run #534 timing baseline, Vitest phase timings, visual smoke investigation targets, corrected PR #57 validation, and tracked npm-cache cleanup candidate. |
| 2026-11-29 | On `perf/visual-smoke-readiness`, replaced network-idle navigation and fixed sleeps with explicit UI readiness waits; CI validation and timing comparison pending. |
