# Gameplay Depth Overhaul — Implementation Plan

**Status:** Batch 0 source audit advanced; runtime/config/accessibility/clinic verification still open  
**Spec:** `docs/superpowers/specs/2026-11-29-gameplay-depth-overhaul.md`

## Working rules

- Keep each batch small enough to review and test independently.
- Do not rewrite all engines in one change.
- Add or update tests before changing a mechanic.
- Preserve the current `EngineProps` boundary and GamePlayer persistence unless a separately justified migration is approved.
- Do not merge or deploy. Stop after each PR is pushed and wait for GitHub Actions.
- Update the audit and therapist playthrough checklist as work progresses.
- Treat a green CI run as permission to proceed to the next reviewable batch, not as evidence that the entire redesign is complete.

## Batch 0 — establish the real baseline

- [x] Verify all 29 declared engine keys are registered.
- [x] Confirm the Generic fallback is a decorative, non-config-driven activity and identify it as a silent-fallback defect.
- [x] Confirm the GamePlayer metric serialization boundary and therapist review's trace/summary distinction.
- [x] Inventory source-level adaptive config, recorder/metrics, and direct language handling across all engine components.
- [ ] Generate an exact active catalog inventory from runtime `allGames`, including archive state, engine, config keys, and duplicate objectives.
- [ ] Validate every active config against the actual engine schema and rendered task.
- [ ] Review all child-facing EN/SQ copy, including dynamic and therapist-authored content.
- [x] Complete the five PlaygroundEngine activity redesigns; Sandy Shapes, Slide Fun, Bench Buddies, Swing Together, and See-Saw Balance now have dedicated mechanics with EN/SQ component coverage. See-Saw Balance CI passed on PR #61 exact head `a464eaafdc44d292c83d128cc38014850a848249` (run `46521834297`); manual therapist playthrough remains open.
- [x] Make CountingEngine follow the selected app language rather than relying only on per-game locale config; review SocialEngine's unused `config.scenarios` field remains open.
- [x] Remove age bands, developmental-stage labels, and universal response-mode claims inferred solely from difficulty; preserve only explicitly authored metadata.
- [ ] Exercise touch, keyboard, switch, dwell, AAC, and caregiver paths for each engine.
- [ ] Verify trace quality and persistence for every engine, not just the shared serialization boundary.
- [ ] Check calm mode, reduced motion, sound, pause/exit, and timer behavior in rendered activities.
- [x] Author a therapist/QA playthrough checklist covering setup, child control, support, response modes, completion, persistence, trace, and therapist review (`docs/gameplay/therapist-playthrough-checklist.md`).
- [ ] Execute the checklist against every active engine/configuration and complete supervised usability review.
- [x] Record confirmed findings and remaining unknowns in `docs/gameplay/game-catalog-audit.md`.

**Exit condition:** no implementation assumptions remain based only on engine names or stale plans; every active game config and user interaction has been checked against the actual runtime.

## Batch 1 — shared foundations (only those justified by Batch 0)

**Progress:** registry safety slice implemented; remaining shared foundations are intentionally deferred until the catalog/config audit identifies repeated needs.

- [x] Replace silent GenericEngine fallback with an accessible unsupported-engine state and registry guard tests.
- [ ] Add typed, deterministic scene-state transition helpers only where multiple pilot engines need them.
- [ ] Define composable feedback and progression primitives that preserve each mechanic's identity.
- [ ] Normalize optional support ladders without changing child response-mode availability.
- [ ] Define mechanic-specific evidence adapters; distinguish scored trials from open-ended participation.
- [x] Add registry tests for active catalog coverage and unsupported-engine non-completion.
- [ ] Add unit tests for state transitions, one-time completion, prompt attribution, and calm/reduced-motion behavior.
- [ ] Keep existing engines working without migration.

**Exit condition:** shared systems improve consistency without forcing a universal game layout.

## Batch 2 — vertical-slice pilots

The first pilot targets are Building, Counting, Sorting, and Social Story. Building has a spatial-placement slice plus three authored open-construction scenes (garden, city, ocean); Counting has a three-scene picnic-preparation loop with EN/SQ copy, authored plural labels, child-reversible target quantities, and per-scene participation evidence; Sorting has contextual destinations and collection state, plus an open-ended playroom collection with child-directed placement, undo, movable earlier placements (including from the review screen), localized accessible names and selected state for placed-item controls, and participation-only completion; Social Story now reveals authored consequences, routes choices through connected follow-up scenes without right/wrong gating, and lets a child revise a response after seeing its consequence but before continuing; route history and revisions are recorded without scoring social ability. Sorting still needs further runtime/accessibility review. Confirm this choice against the completed config audit before implementation. Each pilot must include:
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

## Current implementation checkpoint

PR #61 has progressed through the Social Story evidence/content slice, AAC localization, single-switch pause/resume, open-ended Building and Sorting, Counting Picnic, unsupported-engine fallback removal, therapist metric integrity, and Sequence and Memory Albanian localization. The latest verified green run before the current Slide Fun slice is Actions run `46488429256` on exact PR head `a7d45fcff86563ef09bf3b281bee440547ded197`; all 16 steps passed. Three of the five PlaygroundEngine catalog activities now have dedicated interactions: Sandy Shapes has an open-ended shape-placement canvas with undo and child-controlled finish; Slide Fun models a playground turn with a visible friend/child state, queue choices, climb steps, help request, readiness, descent, and optional invitation for the next turn; Bench Buddies models an invitation, negotiation of a shared pretend-play activity, reciprocal idea contributions, quiet co-presence, personal-space choice, and breaks. Each records unscored participation, includes EN/SQ child-facing copy, and has component and catalog smoke coverage. The evidence limitations explicitly disclaim proof of real-world performance or social competence. CI for the current Bench Buddies commits is pending. The therapist/QA playthrough checklist has been authored but not executed. A source audit found that `game-239` (“Action Words: Move & Copy”) was configured to use TappingEngine, which only records moving-target taps; it did not implement or evidence imitation. The activity was initially archived with a regression test and documented rationale; it has since been restored with a dedicated action-imitation engine and an explicit evidence boundary (see follow-up below). Remaining Batch 0 checks—including exact runtime catalog inventory, config-to-render validation for every active entry, EN/SQ copy review, input-mode/runtime verification, persistence/replay, sensory behavior, and supervised usability—remain open. A follow-up source pass identified the remaining three PlaygroundEngine activities, broad engine-level EN/SQ gaps, and an unused SocialEngine scenario-count config. CountingEngine now follows the selected app language instead of stale per-game locale config, with rendered EN/SQ regression coverage. These are documented in `docs/gameplay/game-catalog-audit.md` and added as focused follow-up tasks. Do not merge or deploy without explicit approval.


### Follow-up — See-Saw Balance implementation

See-Saw Balance now routes to a dedicated interactive lever-play simulation rather than the generic four-scene choice picker. The child places a light or heavier character at one of three distances from the pivot; a modeled friend occupies the opposite side. The beam angle and live text status are derived from weight × distance, so moving a character changes the simulated balance. The child can move/change their character, accept or decline the friend's suggested move, undo, reset, and finish at any time. EN/SQ copy, native accessible controls, calm-mode behavior, and reduced-motion transition handling are included. The design and manual verification checklist is in `docs/gameplay/seesaw-balance-design.md`.

The session is participation-only and records the final simulated arrangement. It does not assess physical balance, strength, motor coordination, social ability, communication, playground safety, or transfer of learning. Component regression tests have been added for route, lever direction, equal-torque configurations, partner suggestion, undo, early finish, and unscored evidence. CI has not yet been checked for this implementation; the manual therapist playthrough is not yet executed. Do not merge or deploy without explicit approval.


### Follow-up — Action Words: Move & Copy

The previously archived `game-239` now routes through a dedicated `action-imitation` engine instead of TappingEngine. The child chooses one of six simple movements, sees a user-triggered visual buddy demonstration, and can ask a caregiver to model it. All movements offer seated or reduced-range alternatives. Child responses include “I tried it”, watch only, help, another action, break, and finish; none are required and there is no timer or fixed round count.

The trace separates child-selected responses from caregiver-confirmed modelling. “I tried it” is explicitly a child selection, not observed imitation. Completion is unscored; the app does not assess movement, imitation accuracy, motor ability, coordination, or real-world transfer. EN/SQ copy, calm/reduced-motion handling, native controls, component tests, and a manual playthrough checklist are included. Automated CI for this new slice is pending; do not merge or deploy without explicit approval.
