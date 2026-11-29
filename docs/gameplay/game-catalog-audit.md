# Game catalog audit — first-pass findings

**Date:** 2026-11-29  
**Branch:** `feat/gameplay-depth-overhaul`  
**Status:** Partial source audit; not a clinical validation or completed catalog review

This document records only findings confirmed by reading the current source. The full catalog-by-catalog review remains open. The old 2026-10-11 game-feel draft is not an accurate description of today's engine wiring and must not be used as the implementation baseline.

## Runtime architecture verified

- `src/components/game/GameEngineView.tsx` contains a typed `ENGINE_COMPONENTS: Record<GameEngine, ComponentType<GameEngineProps>>` mapping all 29 members of the current `GameEngine` union.
- The runtime uses the registry and falls back to `GenericEngine` only if a runtime engine key is unexpectedly absent. The current declared union is fully mapped.
- `GenericEngine` is still a weak safety fallback: it displays the game description and asks the player to tap five fixed decorative symbols. It does not use the configured learning content, record a session trace, or provide an actual task. This should remain unreachable for built-in games and be replaced with an explicit, accessible unknown-engine state or a genuinely config-driven fallback.
- The runtime has dedicated engines for the major play families. The redesign should improve them selectively rather than replace the registry with one universal engine.

## Confirmed first-pass findings

### P1 — Building is closer to ordered piece selection than spatial construction

**Source:** `src/components/game/engines/BuildingEngine.tsx`

- The current activity reads a template as an ordered list of piece identifiers.
- The child selects the next expected piece from a tray; the UI fills the next slot. The blueprint reveals pieces according to difficulty/support.
- This is a useful model-following mechanic, but the scene itself is not spatially assembled: the same piece order is represented by generic progress slots rather than a structure whose layout changes.
- The engine counts mistakes locally and uses them to reduce the final score, but it does not create a session recorder or pass structured completion metrics. The therapist therefore cannot inspect a structured piece-by-piece trace from this engine.
- There is partial EN/SQ UI copy in the component, which is a useful foundation.

**Design direction:** evolve it into visible construction with meaningful piece placement and a finished scene, not just ordered selection. Add a deterministic placement model, optional blueprint/ghost support, multiple valid access routes, and evidence that records piece selection, placement, support, and completion. Do not score a placement error as a character flaw; provide a calm retry.

### P1 — Social story uses a binary answer model for scenarios with multiple valid responses

**Source:** `src/components/game/engines/SocialStoryEngine.tsx`

- The built-in content includes scenarios with two choices marked `correct: true`, so the content already recognizes multiple valid responses.
- The runtime still models each choice as a binary correct/incorrect value. Incorrect choices lower a local score and are temporarily locked out while the child retries.
- Feedback can privilege a spoken response (for example, "try asking with words") even though communication may be verbal, AAC, gesture, pointing, or another accessible mode.
- The engine has no session recorder or structured completion metrics; completion reports only the accumulated score.
- It has a small explicit EN/SQ copy dictionary, but the dictionary-based approach is fragile as content grows.

**Design direction:** make this a branching, consequence-led story activity. Distinguish unsafe actions from different acceptable ways to solve a situation; do not force a single "socially correct" personality. Allow the child to choose a valid alternative, communicate a boundary, ask for help, wait, or opt out when the scenario supports it. Record the selected action and observable adult support, not a clinical interpretation of social competence. Localize scenario content as structured EN/SQ data rather than translating by exact string lookup.

### P1 — Counting has a single answer and no changing play-world goal

**Source:** `src/components/game/engines/CountingEngine.tsx`

- The engine renders one group of objects, derives one answer from `max`, and presents number choices.
- It records a trial and useful evidence, including whether the child requested audio instructions.
- The interaction is mathematically meaningful, but it is a single static count rather than a multi-beat play activity. The objects do not serve a visible purpose beyond being counted.
- The visible instructions and answer feedback are hard-coded in English in this component.

**Design direction:** build short goal-based rounds (for example, prepare a table, fill a basket, or feed a set of animals) where one-to-one counting changes the scene. Preserve the existing trial and prompt-attribution evidence, and localize every child-visible string.

### P1 — Sorting is a valid classification task but has little consequence or scene progression

**Source:** `src/components/game/engines/SortingEngine.tsx`

- The engine presents one emoji item at a time and asks the child to choose a category.
- It records the item, category choices, correctness, and retries; this is a useful evidence foundation.
- Correct sorting advances the item counter, but does not visibly reorganize a scene or give the item a meaningful destination.
- The component's child-facing instructions and feedback are hard-coded in English.

**Design direction:** use concrete destinations and consequences (for example, putting objects away, preparing a picnic, or sorting a park clean-up). Each accepted choice should change the scene. Preserve the honest trial trace and make category labels/content bilingual.

### Keep / protect — Matching and Choice Request

**Sources:** `MatchingEngine.tsx`, `ChoiceRequestEngine.tsx`

- Matching already has multiple variants (including open, flip, and shadow forms), authored content support, adaptive configuration, and a session trace. Audit the variants and content quality before changing it.
- Choice Request already has varied everyday scenarios, adaptive configuration, a request ladder, multiple communication strategies/modalities, session recording, and sensory feedback. Preserve modality equivalence and child agency. Its next improvement should be scenario depth and realistic consequences, not a rewrite of the communication model.

## Cross-engine source scan

A lightweight source scan across the engine files found uneven use of shared systems:
- Adaptive game configuration is used by most engines, but not all. Open-ended play may intentionally avoid difficulty adaptation; verify rather than add it mechanically.
- Session recording and completion metrics are not universal. Building and Social Story were confirmed examples without a recorder/structured metrics.
- Accessibility semantics, sensory feedback, and progress presentation vary by engine. Raw counts of ARIA attributes or animation calls are not quality scores; review the actual interaction and test with each access method.
- Several engines do not consume `LanguageContext` directly. That is a warning that hard-coded interface copy may remain English even when game content is localized elsewhere. Complete a rendered EN/SQ copy audit before marking localization done.

## Initial priority proposal

| Priority | Engine | Reason | First measurable improvement |
|---|---|---|---|
| 1 | Social Story | Binary model conflicts with multiple acceptable choices; weak evidence; limited consequence | Branching scenarios, multiple valid outcomes, no speech-only redirect, honest action trace |
| 2 | Building | "Construction" is mostly ordered selection; no structured piece trace | Spatial board with visible scene assembly and piece-placement evidence |
| 3 | Counting | Static one-round counting; English-only component copy | Goal-based multi-round scene with one-to-one counting and EN/SQ UI |
| 4 | Sorting | Classification has little consequence; English-only component copy | Destination-based sorting with scene changes and retained trial trace |
| 5 | Generic fallback | Decorative five-tap placeholder | Unreachable for known engines; clear unknown-engine guard and tests |

This ordering is provisional. The complete catalog audit may uncover higher-severity defects or engines that should be protected rather than rewritten.

## Not yet verified

- Full count and per-engine distribution of active catalog entries.
- Every game config against the content actually rendered by its engine.
- All child-facing EN/SQ strings, including dynamic content packs and therapist-authored content.
- Keyboard, switch, dwell, AAC, caregiver, and touch behavior for every engine.
- Every engine's result trace through GamePlayer, API persistence, and therapist review.
- Real clinic usability with therapists and children.

Do not claim these items are complete until they have been tested.
