# Gameplay Depth Overhaul — Implementation Plan

**Status:** Initial execution plan; update after catalog audit  
**Spec:** `docs/superpowers/specs/2026-11-29-gameplay-depth-overhaul.md`

## Working rules

- Keep each batch small enough to review and test independently.
- Do not rewrite all engines in one change.
- Add or update tests before changing a mechanic.
- Preserve the current `EngineProps` boundary and GamePlayer persistence unless a separately justified migration is approved.
- Do not merge or deploy. Stop after each PR is pushed and wait for GitHub Actions.
- Update the audit and therapist playthrough checklist as work progresses.

## Batch 0 — establish the real baseline

- [ ] Enumerate every active catalog entry and group by engine and mechanic family.
- [ ] Inspect every engine component and all config shapes consumed by the catalog.
- [ ] Compare authored-game engine schemas with runtime support.
- [ ] Trace each engine's actual evidence output through GamePlayer persistence and therapist review.
- [ ] Inventory response-mode support (touch, keyboard, switch, dwell, AAC, caregiver).
- [ ] Inventory calm-mode, reduced-motion, pause/stop, and SQ localization behavior.
- [ ] Run focused game tests, client typecheck, lint, and full production-readiness workflow.
- [ ] Produce `docs/gameplay/game-catalog-audit.md` with P0/P1/P2/Keep findings and concrete evidence.

**Exit condition:** no implementation assumptions remain based only on engine names or stale plans.

## Batch 1 — shared foundations (only those justified by Batch 0)

- [ ] Define typed, deterministic game-state transition helpers for scene-based activities.
- [ ] Define composable feedback and progression primitives that preserve each mechanic's identity.
- [ ] Normalize optional support ladders without changing child response-mode availability.
- [ ] Define mechanic-specific evidence adapters; distinguish scored trials from open-ended participation.
- [ ] Add unit tests for state transitions, one-time completion, prompt attribution, and calm/reduced-motion behavior.
- [ ] Keep existing engines working without migration.

**Exit condition:** shared systems improve consistency without forcing a universal game layout.

## Batch 2 — vertical-slice pilots

Choose 2–3 activities after the audit, from different mechanic families. Each pilot must include:
- an improved play loop with meaningful world-state changes;
- original, varied content and clear child-facing instructions;
- adaptive challenge/support that changes the task;
- AAC/accessibility and calm-mode coverage;
- honest trace/evidence and therapist-facing interpretation;
- unit, component, catalog, and persistence regression tests;
- a manual therapist playthrough checklist.

**Exit condition:** all pilots meet the ten quality gates in the spec and the full CI workflow is green.

## Batch 3 — engine-family batches

Implement in focused PRs, ordered by audit severity and clinic value:
1. visual discrimination, matching, sorting;
2. sequencing, counting, memory, listening;
3. construction, tracing, motor interaction;
4. communication/AAC;
5. social/story/flexible thinking;
6. regulation and open-ended pretend play.

The order may change based on audit findings. Protect already-strong engines with regression tests instead of rewriting them.

## Batch 4 — catalog content and polish

- [ ] Replace confirmed placeholder or misleading content with original, context-rich content.
- [ ] Increase within-engine scene and objective variation.
- [ ] Ensure SQ/EN strings and therapist prompts are complete.
- [ ] Add catalog-wide checks for missing goals, empty content packs, unsupported config, and generic fallbacks.
- [ ] Review visual assets for semantic clarity and consistent rendering; do not replace functional AAC symbols with decorative art.

## Batch 5 — clinic validation

- [ ] Create a therapist playthrough checklist covering setup, child control, support, response modes, completion, and result review.
- [ ] Gather structured usability feedback from therapists/caregivers.
- [ ] Separate usability/engagement observations from clinical outcome claims.
- [ ] Prioritize fixes from observed sessions before broad rollout.

## First implementation checkpoint

Do not begin a broad engine rewrite before Batch 0 is complete. The first code PR should fix any confirmed P0 findings and add the audit guardrails. Then pilot the weakest high-value activity rather than spreading superficial changes across the entire catalog.
