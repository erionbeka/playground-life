# Game catalog audit — source-level findings and remaining validation

**Date:** 2026-11-29  
**Branch:** `feat/gameplay-depth-overhaul`  
**Status:** Source-level audit in progress; runtime/accessibility and clinic validation remain open

This audit replaces stale assumptions from earlier game-feel drafts. It distinguishes what source inspection confirms from what still needs hands-on testing. It is not a clinical validation and does not establish treatment efficacy.

## Runtime architecture

- `src/data/games.ts` defines the catalog and the `GameEngine` union.
- `src/components/game/GameEngineView.tsx` has a typed registry covering all 29 declared engine keys. Three playground keys (`sandbox`, `slide`, `bench`) share the Playground engine; the remaining keys map to dedicated engine components.
- The registry is not the same as a catalog-quality guarantee: an engine can be wired correctly while its activity is shallow, its content mismatched, or its evidence incomplete.
- The former `GenericEngine` rendered the game description and a fixed five-symbol tap sequence without consuming the configured task or recording evidence. PR #61's follow-up now removes it from runtime routing: an unknown engine key renders a localized, accessible unavailable state and cannot complete a placeholder activity. The old component file remains as dead code pending a repository-wide reference check; it is not in the engine registry.
- The catalog has an archive mechanism in `src/data/gameArchive.ts`. Archived entries must be excluded from active-game claims and from new catalog-quality acceptance checks, while their replacement links/reasons should remain valid.

## Evidence path — confirmed boundaries

- Engines that pass `GameCompletionMetrics` use `withTrace` / `gameMetrics` to attach trial/event traces and derived summaries.
- `GamePlayer.handleGameComplete` serializes the structured metric fields and trace into the result passed to `completeGame`. The app's result submission therefore has a supported path for trace-bearing results.
- `HomeworkReview` distinguishes results with a replay trace from summary-only results and exposes an “Open evidence” path for trace-bearing sessions. This is a real therapist-facing review path, not just an engine-local recorder.
- This does **not** prove that every engine emits meaningful or correctly attributed evidence. A recorder can exist while capturing weak stimuli, omitting support/prompt information, or scoring an exploratory activity inappropriately. Each engine still needs a mechanic-specific evidence review.
- Older saved results may legitimately have no trace; review must continue to support summary-only records.

## Cross-engine source inventory

The following is a static source inventory of the 28 engine component files (including the fallback). “Recorder + metrics” means the component contains a session recorder and structured completion-metric path; it does not certify evidence quality. “Language-aware” means the component directly uses language context or explicit localized copy; it does not certify complete EN/SQ coverage.

| Engine component | Adaptive config | Recorder + metrics | Direct language handling | Source-level note |
|---|---:|---:|---:|---|
| Building | Yes | **No** | Yes | Ordered piece selection; no spatial scene assembly or structured piece trace |
| Choice Request | Yes | Yes | Yes | Strong modality/request foundation; preserve and deepen real-world scenarios |
| Comment | Yes | Yes | Yes | Preserve open-ended comments and “no thank you” options; audit content variety |
| Counting | Yes | Yes | **No** | Single static count; child-facing interface copy needs EN/SQ review |
| Echoic | Yes | Yes | No | Imitation activity; audit sound choices, opt-out, and non-vocal participation boundaries |
| Face Builder | Yes | Yes | No | Inspect whether facial-part matching is framed as play rather than normative appearance |
| Flexible Thinking | Yes | Yes | No | Archived content concerns exist; inspect each active prompt/answer pairing before expanding |
| Unsupported engine state | No | No | Yes | Localized blocking state; no interaction or completion path |
| Intraverbal | Yes | Yes | No | Audit spoken-response assumptions and alternative response paths |
| Listen | Yes | Yes | No | Audit instruction replay, listening burden, and visual/gesture access |
| Magic Toys | Yes | Yes | No | Open-ended toy play; preserve exploration and avoid turning it into a scored quiz |
| Matching | Yes | Yes | No | Multiple variants; audit variant-specific rules, visual clarity, and authored content |
| Memory | Yes | Yes | No | Audit timing, preview/replay supports, and whether challenge adapts without pressure |
| Odd One Out | Yes | Yes | No | Reasoning task; multiple defensible answers/content ambiguity need review |
| Pattern Next | Yes | Yes | No | Audit whether patterns are unambiguous and difficulty changes task complexity |
| Playground | No | Yes | No | Exploratory multi-step play; no adaptive config may be appropriate, not automatically a defect |
| Recognition | Yes | Yes | No | Audit naming/recognition claims against actual target sets and response modes |
| Regulation | Yes | Yes | No | Protect child agency; do not reward compliance or treat calmness as a required outcome |
| Sentence Builder | Yes | Yes | No | Audit grammar/content flexibility and acceptability of alternate sentence forms |
| Sequence | Yes | Yes | No | Current repeat-the-sequence loop; inspect real-world sequence validity and support choices |
| Situation Feelings | Yes | Yes | Yes | Audit emotion examples for context and avoid inferring internal state from a picture |
| Social | Yes | Yes | No | Unscored exploratory choices are directionally sound; story copy and consequences need depth |
| Social Story | No | Yes (added in PR #61) | Yes | Recorder added; still binary accepted/not-accepted choices, not a branching consequence-led story |
| Sorting | Yes | Yes | No | Category choice advances item but does not give it a meaningful destination or alter a scene |
| Sound Memory | Yes | Yes | No | Audit volume, replay control, sound sensitivity, and visual equivalents |
| Tapping | Yes | Yes | No | Audit target motion, speed adaptation, motor access, and avoidance of reaction-pressure |
| Tracing | Yes | Yes | No | Audit path tolerances, pointer/switch alternatives, and whether accuracy is over-weighted |
| What's Missing | Yes | Yes | No | Audit memory/visual scan load and whether “missing” items are unambiguous |

### What this inventory does and does not say

- 26 of the 27 actual activity engine components have source-level recorder/metrics integration. Building is the confirmed gap; the unsupported-engine state is not an activity and intentionally has no recorder.
- Only a small subset of engine components directly handles EN/SQ language. GamePlayer localizes catalog configuration, but that does not automatically translate hard-coded instructions, feedback, accessibility labels, or dynamic content inside an engine.
- Adaptive config is absent from Playground and Social Story. Playground is exploratory and may intentionally remain non-adaptive; Social Story needs a deliberate support model rather than automatic difficulty.
- The app provides shared AAC/input infrastructure at the GamePlayer level. That does not prove each engine's controls are usable through touch, keyboard, switch scanning, dwell, AAC, or caregiver co-play. Those paths need engine-by-engine interaction tests.

## Confirmed priority findings

### P0 — prevent silent fallback to a fake activity

**Source:** `src/components/game/GameEngineView.tsx`, `src/components/game/engines/GenericEngine.tsx`

The typed registry covers all declared engine keys. The runtime previously fell back to GenericEngine when a key was absent, producing a five-tap decorative interaction unrelated to the game's config or stated learning goal. The follow-up now renders a localized accessible unavailable state, displays the unsupported key for troubleshooting, and exposes no completion control. A regression test verifies all active catalog engines are registered and an unknown key cannot complete a fake game.

**Remaining:** confirm the old GenericEngine component has no remaining imports before deleting the orphan file. No diagnostic telemetry service was found during this pass, so the UI exposes the engine key without inventing a new analytics pipeline.

### P1 — Building needs spatial construction and honest evidence

**Source:** `BuildingEngine.tsx`

The child selects the next expected piece from a tray and fills sequential slots. The blueprint and tray provide a useful model-matching activity, but the scene is not spatially assembled. Mistakes are counted locally and reduce score; there is no recorder or structured completion metrics.

**Required direction:** build an actual scene board with spatial placement, optional ghost/blueprint support, meaningful scene changes, deterministic placement rules, accessible alternate placement controls, and a piece-by-piece trace. Keep multiple valid construction routes where the objective allows them. Do not equate a placement error with poor ability or character.

### P1 — Social Story needs real branches and non-mastery evidence

**Source:** `SocialStoryEngine.tsx` (current PR #61 branch)

PR #61 adds session recording, structured metrics, Albanian alternatives, and feedback that does not require speech. That improves the evidence path, but does not complete the activity redesign:
- PR #61's next slice replaces accepted/rejected gating with authored choice consequences. Every selected option advances to a visible "What happens next" panel; the branch records the selected response and consequence without correctness or safety scoring.
- The first three scenarios now include distinct consequences for asking, pointing, choosing another activity, waiting, cheering, showing a card, requesting more time, throwing, pushing, or grabbing.
- The story remains a short, linear sequence of situations with choice-specific consequences, not a fully interconnected narrative graph. Richer multi-scene branching and caregiver co-play remain future work.
- The recorder describes the selected branch and scene navigation only. It must not be interpreted as a measure of social competence, compliance, or real-world behavior.

**Required direction:** use authored response classes (for example, boundary, request, wait, help, opt out, unsafe) and branching consequences. Allow more than one safe/valid path. Keep the evidence descriptive: selected action, branch followed, supports offered, and whether the child chose to continue. Do not report social mastery from story choices.

### P1 — Counting needs purposeful multi-beat scenes

**Source:** `CountingEngine.tsx`

The engine now runs a three-scene picnic-preparation loop: count the items needed for each step, then see the picnic progress. It supports EN/SQ child-facing copy, replayable audio instructions, support-level quantity ranges, and records each scene's selected quantity, retries, and prompt request. It remains a structured quantity-choice activity, not a free-form one-to-one counting assessment; interpret its trace as in-game choices only.

**Required direction:** Continue deepening the picnic scenes so accepted quantities visibly change the basket/table contents, add one-to-one object selection where appropriate, and verify AAC/switch/dwell/caregiver access in runtime. Keep evidence limited to in-game choices and retries.

### P1 — Sorting needs destinations and consequences

**Source:** `SortingEngine.tsx`

The engine records item/category/correctness/retry evidence. The current interaction is still one emoji item and a category choice; accepted items do not visibly move to a destination or reorganize a meaningful scene. Direct EN/SQ interface handling is absent.

**Required direction:** use real destinations and purposeful scenes (tidy a playroom, prepare a picnic, park clean-up). Keep category distinctions unambiguous, allow calm correction, and localize item labels, category names, instructions, and feedback.

### Keep / protect — Matching and Choice Request

**Sources:** `MatchingEngine.tsx`, `ChoiceRequestEngine.tsx`

- Matching already has multiple variants, authored content, adaptive configuration, a recorder, and metrics. Audit each variant and its content before rewriting.
- Choice Request already has everyday scenarios, adaptive configuration, request ladders, multiple communication strategies/modalities, a recorder, and localization handling. Preserve modality equivalence, access to “stop” and “break”, and child agency. Improve scenario realism rather than replacing its communication model.

### P1/P2 — other engine families requiring focused review

- **Social / open-ended play:** keep exploratory choice and unscored participation. Add consequence and richer scene variation without turning the activities into compliance tests.
- **Regulation:** child chooses whether and how to participate. A regulation choice or break is not a failed round; do not infer emotional state from a selection.
- **Echoic / intraverbal / listen:** inspect speech/listening assumptions and provide equivalent non-vocal or visual participation where the activity objective allows it.
- **Face Builder / Situation Feelings:** avoid normative appearance or emotion-labeling claims. A face picture is not proof of a child's or another person's internal state.
- **Memory / sound memory / sequence:** inspect timing, replay, and sensory load. Timers must not create urgency or punish slower processing.
- **Tracing / tapping:** inspect motor tolerance, switch/dwell/keyboard alternatives, target size, speed, and reduced-motion behavior.
- **Flexible Thinking / Odd One Out / Pattern Next:** validate every prompt and answer set for ambiguity and more than one defensible solution before adding volume.

## Evidence and design rules for all future work

1. Do not turn all activities into multiple-choice quizzes. Open-ended play, regulation, communication, and pretend play need different success models.
2. Distinguish task completion, accepted task responses, exploratory participation, and clinical goal progress. They are not interchangeable.
3. Record observable actions and support offered; do not infer diagnosis, motivation, emotional state, social competence, or treatment response.
4. Keep AAC, gesture, pointing, switch, dwell, keyboard, touch, and caregiver-supported routes equivalent where appropriate to the objective.
5. No leaderboards, competitive rankings, punitive failure states, pressure timers, or shaming feedback.
6. Every game must allow a child to pause, stop, ask for help/break, communicate “no”, or choose an alternative where the context permits.
7. Preserve existing result idempotency, assignment boundaries, consent, and persistence contracts. Do not modify auth or clinic boundaries as part of game-feel work.

## Remaining Batch 0 work

- [ ] Generate an exact active catalog inventory from the runtime `allGames` array, including IDs, archive state, engine, config keys, and duplicate objectives.
- [ ] Validate every active config against the actual engine schema and rendered task; flag unused config keys and fallback content.
- [ ] Review all child-facing EN/SQ copy in rendered screens, including dynamic and therapist-authored content.
- [ ] Exercise touch, keyboard, switch, dwell, AAC, and caregiver paths per engine; shared wrappers alone are not sufficient evidence.
- [ ] Verify the full trace path for each engine: event/trial quality → GamePlayer result serialization → API save → HomeworkReview replay.
- [ ] Check calm mode, reduced motion, sound controls, pause/exit, and no-timer behavior in actual rendered activities.
- [ ] Produce a therapist playthrough checklist and complete supervised usability review before clinic claims.

### Batch 1 progress — registry safety

- [x] Remove the silent GenericEngine runtime fallback.
- [x] Render a localized accessible unavailable state for unknown engine keys; do not allow a fake completion.
- [x] Add tests for active catalog registry coverage and unsupported-engine behavior.
- [ ] Confirm no remaining imports of the old GenericEngine file, then remove the orphan.

Do not mark Batch 0 complete until the above checks have evidence. The source inventory narrows the work; it does not replace the remaining runtime and clinic review.
