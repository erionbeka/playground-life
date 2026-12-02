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
| Building | Yes | Yes | Yes | Spatial piece placement with undo and trace; current goals remain model-led rather than fully open-ended |
| Choice Request | Yes | Yes | Yes | Strong modality/request foundation; preserve and deepen real-world scenarios |
| Comment | Yes | Yes | Yes | Preserve open-ended comments and “no thank you” options; audit content variety |
| Counting | Yes | Yes | Yes | Three picnic-preparation scenes with object placement; participation trace is deliberately unscored |
| Echoic | Yes | Yes | Yes | Reworked as optional sound exploration; child and caregiver reports are separate, unscored events; rendered EN/SQ coverage added |
| Face Builder | Yes | Yes | No | Inspect whether facial-part matching is framed as play rather than normative appearance |
| Flexible Thinking | Yes | Yes | Yes | Changed-plan options are child-selected and unscored; authored scenario content still needs therapist review |
| Unsupported engine state | No | No | Yes | Localized blocking state; no interaction or completion path |
| Intraverbal | Yes | Yes | No | Audit spoken-response assumptions and alternative response paths |
| Listen | Yes | Yes | No | Audit instruction replay, listening burden, and visual/gesture access |
| Magic Toys | Yes | Yes | No | Open-ended toy play; preserve exploration and avoid turning it into a scored quiz |
| Matching | Yes | Yes | No | Multiple variants; audit variant-specific rules, visual clarity, and authored content |
| Memory | Yes | Yes | Yes | EN/SQ instructions, support/stage labels, common item labels, feedback, and accessible choice names are localized; custom authored labels still require content-level translation review |
| Odd One Out | Yes | Yes | No | Reasoning task; multiple defensible answers/content ambiguity need review |
| Pattern Next | Yes | Yes | No | Audit whether patterns are unambiguous and difficulty changes task complexity |
| Playground | No | Yes | No | Exploratory multi-step play; no adaptive config may be appropriate, not automatically a defect |
| Recognition | Yes | Yes | No | Audit naming/recognition claims against actual target sets and response modes |
| Regulation | Yes | Yes | No | Protect child agency; do not reward compliance or treat calmness as a required outcome |
| Sentence Builder | Yes | Yes | No | Audit grammar/content flexibility and acceptability of alternate sentence forms |
| Sequence | No | Yes | Yes | Child-led step arrangement with move/remove controls and participation-only evidence; runtime input access and therapist review remain open |
| Situation Feelings | Yes | Yes | Yes | Audit emotion examples for context and avoid inferring internal state from a picture |
| Social | Yes | Yes | No | Unscored exploratory choices are directionally sound; story copy and consequences need depth |
| Social Story | No | Yes | Yes | Every authored choice reveals a consequence and records the selected branch; story is still a short linear sequence, not an interconnected graph |
| Sorting | Yes | Yes | Yes | Contextual destinations collect accepted items and alter the scene; categorization is still the core mechanic |
| Sound Memory | Yes | Yes | No | Audit volume, replay control, sound sensitivity, and visual equivalents |
| Tapping | Yes | Yes | No | Audit target motion, speed adaptation, motor access, and avoidance of reaction-pressure |
| Tracing | Yes | Yes | No | Audit path tolerances, pointer/switch alternatives, and whether accuracy is over-weighted |
| What's Missing | Yes | Yes | No | Audit memory/visual scan load and whether “missing” items are unambiguous |

### What this inventory does and does not say

- All 27 actual activity engine components now have source-level recorder/metrics integration. This does not certify evidence quality; the unsupported-engine state is not an activity and intentionally has no recorder.
- Only a small subset of engine components directly handles EN/SQ language. GamePlayer localizes catalog configuration, but that does not automatically translate hard-coded instructions, feedback, accessibility labels, or dynamic content inside an engine.
- Adaptive config is absent from Playground and Social Story. Playground is exploratory and may intentionally remain non-adaptive; Social Story needs a deliberate support model rather than automatic difficulty.
- The app provides shared AAC/input infrastructure at the GamePlayer level. That does not prove each engine's controls are usable through touch, keyboard, switch scanning, dwell, AAC, or caregiver co-play. Those paths need engine-by-engine interaction tests.
- The persistent AAC bar now renders its sentence strip in Albanian as well as English, matching the localized word buttons and speech output; a GamePlayer regression test covers the Albanian sentence strip. Sequence and Memory now localize their core child-facing instructions, feedback, common labels, and support details, with rendered regression tests. These are focused fixes, not evidence that all engine-specific AAC or switch/dwell paths or all therapist-authored content are fully validated.

### Catalog metadata integrity

The catalog previously inferred age bands directly from difficulty ("easy" became ages 0–4, "medium" 3–6, and "hard" 5–8), and injected a universal list of response modes plus developmental-stage labels into every game. Difficulty is not an age-suitability assessment, and a shared GamePlayer input layer does not prove that every engine supports every listed response mode. The enhancer now preserves only explicitly authored metadata and does not invent these claims. Age suitability and per-engine access modes remain to be documented from actual content and interaction testing.

## Confirmed priority findings

### P0 — prevent silent fallback to a fake activity

**Source:** `src/components/game/GameEngineView.tsx`, `src/components/game/engines/GenericEngine.tsx`

The typed registry covers all declared engine keys. The runtime previously fell back to GenericEngine when a key was absent, producing a five-tap decorative interaction unrelated to the game's config or stated learning goal. The follow-up now renders a localized accessible unavailable state, displays the unsupported key for troubleshooting, and exposes no completion control. A regression test verifies all active catalog engines are registered and an unknown key cannot complete a fake game.

**Remaining:** confirm the old GenericEngine component has no remaining imports before deleting the orphan file. No diagnostic telemetry service was found during this pass, so the UI exposes the engine key without inventing a new analytics pipeline.

### P1 — Building needs more open-ended construction

**Source:** `BuildingEngine.tsx`

The child places pieces into a responsive spatial board; the latest slice adds undo and records placement/undo events. Completion metrics and trace now reach the shared GamePlayer boundary. The engine now supports an explicitly configured open-building mode: children can place any available piece in any open cell, undo the latest placement, and choose when to finish. That path is deliberately unscored and records the child's construction choices. The default guided mode remains model-led with authored target positions.

**Catalog slice added:** Make a Garden, Design a City, and Create an Ocean World are now explicitly configured as open construction activities. Each has a distinct purpose prompt and scene-specific piece tray; children can compose without a target model and decide when to finish. Tests verify the catalog configuration and a child can place a piece in the last board cell. These are original guided-play activities informed by open-ended block play, not standardized assessments.\n\n**Remaining direction:** verify switch/dwell/AAC and caregiver co-play at runtime, and consider a richer canvas with move/remove controls beyond last-action undo. Keep the trace descriptive and do not equate a placement error with poor ability or character.

### P1 — Social Story needs deeper interconnected branches

**Source:** `SocialStoryEngine.tsx`

PR #61 now reveals an authored consequence for every selected choice, advances without right/wrong gating, and records the selected branch without social-ability scoring. Choices include communication, waiting, choosing another activity, asking for help/time, and other realistic responses.

**Latest slice:** authored choices now route to different follow-up scenes. Asking for a turn leads to the waiting scene; grabbing the toy or pushing ahead leads to a repair conversation; choosing another activity can move directly to a shared-play scene. The route is recorded as the sequence of visited scenes, and terminal choices include shared play, parallel play, or a break. Outcomes remain possibilities for discussion, not rules about what a child must do. Children can now change their selected response after seeing its consequence and before continuing; the trace records that a response was revised and which earlier choice it replaced. This preserves the child's ability to reconsider without treating the first selection as a commitment. **Remaining direction:** review caregiver co-play and alternative response access at runtime; keep evidence descriptive and do not report social mastery from story choices.

### P1 — Counting needs richer object-based quantity play

**Source:** `CountingEngine.tsx`

The engine now runs three picnic-preparation scenes with one-at-a-time object placement, undo, explicit continuation, EN/SQ copy, replayable audio instructions, and support-level quantity ranges. Its trace records additions, removals, scene continuation, and completion. It is a guided quantity activity, not a validated assessment of independent real-world counting; interpret the trace as in-game participation only.

**Latest slice:** authored singular/plural labels now cover English and Albanian item names (including irregular English forms); undo remains available at the target until the child explicitly continues. Regression tests cover changing the quantity after reaching the target. **Remaining direction:** verify AAC/switch/dwell/caregiver access in runtime.

### P1 — Sorting needs flexible purposeful play

**Source:** `SortingEngine.tsx`

The engine now presents contextual scenes and destinations that collect accepted items, with EN/SQ copy and trace events for item, destination, correctness, and delivery. Categorization remains a correct-category task; the trace describes in-game classification only.

**Latest slice:** the first catalog sorting activity is now an open-ended playroom collection: every item can go to any destination, the child can undo the last placement, select and move any earlier placement to another collection (including after reaching the review screen), review the finished collections, and finish with items left unplaced. Move selections are recorded as participation events, not scored trials. Placed-item controls expose a stable, localized accessible name and selected state; a regression test exercises selecting and moving an item through the destination controls. Its trace is participation-only with zero scored trials. The other category-led sorting activities retain their guided correctness mechanic. **Remaining direction:** verify AAC/switch/dwell/caregiver access in runtime.

### Echoic — optional sound exploration and evidence provenance

**Source:** `src/components/game/engines/EchoicEngine.tsx`

The previous flow automatically advanced through a fixed sequence after the child pressed “I copied it”, then submitted every round as correct and described the result as adult-confirmed vocal imitation. No adult confirmation control existed, and the app did not observe speech. That was not a defensible evidence path.

The revised activity is a self-paced sound explorer. The child chooses which model to hear and can replay it, select “I tried it”, choose listening-only, request a caregiver model, choose another sound, take a break, or finish. There is no mandatory number of rounds and no automatic progression. Caregiver confirmation of a model and caregiver report of hearing an attempt are separate events from the child's own selections.

Completion is participation-only: zero scored trials, zero accuracy, and no mastery claim. The trace distinguishes sound selection, child self-report, listening-only choice, caregiver model confirmation, and caregiver report. It explicitly states that the app does not observe speech or assess pronunciation, spontaneous language, or communication ability. Child-facing instructions and controls follow the app's English/Albanian language setting.

Rendered tests cover optional response paths, caregiver event provenance, unscored completion, and Albanian labels. Runtime AAC/switch/dwell access, speech-device compatibility, and therapist playthrough remain open. This is a guided sound-exploration activity, not a validated speech assessment or proof of vocal imitation.

### Matching and Recognition — focused source improvements

**Sources:** `MatchingEngine.tsx`, `RecognitionEngine.tsx`, `games.ts`

- Matching category and pair variants now use the app language for their child-facing category/item names, card accessible names, and progress labels where catalog labels have known Albanian equivalents. Category controls and item names have a rendered Albanian regression test. Unknown therapist-authored labels remain unchanged rather than being mistranslated; catalog content still needs a complete EN/SQ audit.
- Recognition prompts, feedback, support-cue explanation, audio-control accessible name, and supported text-item accessible names now follow the app language. The Albanian spoken prompt uses the translated target.
- Recognition evidence now records visual discrimination only; it no longer claims listener responding merely because the child selected a picture after a visual/text prompt.
- The former “Learn Emotions” catalog item is now “Face Picture Search”. It asks the child to find face pictures and does not label or assess the emotions of the person represented.
- The engine-level tests cover Albanian category labels, recognition prompt, accessible audio control, and spoken prompt. Pair-variant playthroughs, every catalog theme, AAC/switch/dwell runtime access, and end-to-end saved trace review remain open.
- Choice Request remains unchanged: preserve modality equivalence, access to “stop” and “break”, and child agency. Improve scenario realism rather than replacing its communication model.

### P1/P2 — other engine families requiring focused review

- **Social / open-ended play:** keep exploratory choice and unscored participation. Add consequence and richer scene variation without turning the activities into compliance tests.
- **Regulation:** child chooses whether and how to participate. A regulation choice or break is not a failed round; do not infer emotional state from a selection.
- **Echoic:** the current slice removes forced imitation completion and scored vocal-trial claims; it provides listening-only, self-reported try, caregiver-model, break, and finish paths with EN/SQ copy. Intraverbal and Listen still need a separate evidence and access review before their metrics can be trusted.
- **Face Builder / Situation Feelings:** avoid normative appearance or emotion-labeling claims. A face picture is not proof of a child's or another person's internal state.
- **Memory / sound memory / sequence:** inspect timing, replay, and sensory load. Timers must not create urgency or punish slower processing.
- **Tracing / tapping:** inspect motor tolerance, switch/dwell/keyboard alternatives, target size, speed, and reduced-motion behavior.
- **Flexible Thinking / Odd One Out / Pattern Next:** validate every prompt and answer set for ambiguity and more than one defensible solution before adding volume.

## Newly confirmed source findings — catalog and configuration pass

### P1 — Playground activities are static choice flows, not the physical-play mechanics their descriptions imply

**Catalog entries:** Sandy Shapes, Slide Fun, Bench Buddies, Swing Together, See-Saw Balance  
**Engines:** `sandbox`, `slide`, and `bench`, all rendered by `PlaygroundEngine.tsx`  
**Source:** `src/data/games.ts`, `src/components/game/GameEngineView.tsx`, `src/components/game/engines/PlaygroundEngine.tsx`

All five entries use one four-scene choice flow. A child selects a suggested idea, can change that selection, and advances through the scenes. The engine reads only the theme key; it does not consume the configured difficulty, support level, learning goal, adult prompt, or success criteria to change the task. For Swing Together and See-Saw Balance, the catalog descriptions claim rhythm coordination or balance with a friend, but the rendered task records choices about those activities rather than performing or measuring those actions. The engine correctly completes as unscored participation and explicitly says it did not verify real-world play, movement, communication, or turn-taking. That evidence disclaimer is sound; the mismatch is between catalog promise and the actual interaction.

**Localization:** the engine has no language-context integration. Its prompts, choices, progress labels, feedback, accessible labels, and spoken instructions are hard-coded in English. The five entries therefore do not follow the app's Albanian language selection.

**Disposition:** treat these five as a focused redesign candidate. Do not simply add animations or claim that the existing choice flow practices physical coordination. Give each activity a mechanic that matches its stated purpose, or revise its catalog description and goal to match the existing reflective-choice activity. Add an EN/SQ rendered test and verify support/adaptation behavior before marking it complete.

### P1 — Localization is not consistently driven by the app language

The source inventory confirms direct language-context handling in only a subset of activity engines. Several engines have hard-coded English child-facing UI and feedback. In particular:

- `PlaygroundEngine` and `SocialEngine` do not read the app language.
- `CountingEngine` now subscribes to the selected app language through `LanguageContext`; legacy per-game `language`/`locale` config no longer overrides the app-wide selection. A rendered regression test checks both directions (Albanian app + English legacy config, and English app + Albanian legacy config), including the spoken instruction path. This resolves the engine-level locale-selection defect, but does not certify all therapist-authored item labels or broader catalog localization.
- Recognition, Magic Toys, Pattern Next, Odd One Out, Face Builder, What's Missing, Sound Memory, Listen, Intraverbal, Sentence Builder, Echoic, Regulation, Flexible Thinking, and Tracing also have no direct language-context integration in their engine source. Their content/config may supply some localized material, but this does not establish complete localization of engine-owned instructions, feedback, and accessible names.

This is a source-level finding, not a claim that every authored content string is untranslated. Rendered EN/SQ review remains required. Localization work should be grouped by engine family and tested with the actual language provider, including spoken prompts and accessible labels.

### P2 — Stale or ignored catalog configuration needs systematic validation

- `SocialEngine` reads the theme and derives the number of scenes from adaptive difficulty/support; its catalog `config.scenarios` value is not consumed. This is currently a misleading/unused configuration field, not evidence that the engine fails to render.
- `PlaygroundEngine` reads only `config.theme`; the category-level learning/adult/support metadata injected by the catalog enhancer does not alter its task.
- `CountingEngine` reads `theme`, `max`, and optional `language`/`locale`; it does not read a generic `count` or `items` field. Each counting catalog config must be checked against those actual keys.

Do not mass-rename or remove config fields until the complete active-catalog inventory identifies every consumer and confirms no therapist-authored compatibility dependency.

## Evidence and design rules for all future work

1. Do not turn all activities into multiple-choice quizzes. Open-ended play, regulation, communication, and pretend play need different success models.
2. Distinguish task completion, accepted task responses, exploratory participation, and clinical goal progress. They are not interchangeable.
3. Record observable actions and support offered; do not infer diagnosis, motivation, emotional state, social competence, or treatment response.
4. Keep AAC, gesture, pointing, switch, dwell, keyboard, touch, and caregiver-supported routes equivalent where appropriate to the objective.
5. No leaderboards, competitive rankings, punitive failure states, pressure timers, or shaming feedback.
6. Every game must allow a child to pause, stop, ask for help/break, communicate “no”, or choose an alternative where the context permits.
7. Preserve existing result idempotency, assignment boundaries, consent, and persistence contracts. Do not modify auth or clinic boundaries as part of game-feel work.


### Therapist reporting — measurement integrity pass

- [x] Remove the combined radar chart that rescaled task scores, attention, communication counts, and separate 1–10 fields into a visually comparable 0–100 shape. These measures have different definitions and are not interchangeable.
- [x] Present recorded app metrics in their own units and show the number of accepted results contributing to each displayed measure.
- [x] Include transition ease as its own explicitly labelled measure rather than only in the former composite chart.
- [ ] Continue validating metric definitions and provenance per engine. A sample count does not establish that different activities use equivalent instrumentation; compare like-for-like activity versions and support conditions only.
- [ ] Verify report PDF and dashboard summaries against real saved sessions, including missing/partial fields and legacy results.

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

### P1 — Flexible Thinking must not score a child's coping or self-advocacy choices

**Source:** `FlexibleThinkingEngine.tsx`, `games.ts`

The previous engine treated any offered alternative as a correct trial, returned a 100% score, and populated flexible-thinking/self-advocacy skill metrics. It also advanced immediately after one choice, preventing the child from revising it, and truncated available alternatives according to difficulty. Those mechanics could make a child-selected coping or communication option look like a measured ability.

**Current slice:** all authored alternatives remain available for the scenario. The child can select and revise an option before explicitly continuing, or stop at any time. Each selection/revision and the finalized scenario choice are recorded as participation events; completion has zero trials, errors, accuracy, score, or mastery metrics. Core instructions, options, scenario prompts, and controls follow the app's English/Albanian setting.

**Verification boundary:** rendered tests cover choice revision, explicit continuation, stop, unscored evidence, and Albanian controls. Authored scenario quality, runtime AAC/switch/dwell/screen-reader use, report rendering, and supervised therapist/caregiver playthroughs remain open. These choices do not establish flexibility, coping, emotional regulation, or self-advocacy ability.

### P1 — Tapping and Tracing need child-paced, accessible interaction

**Sources:** `TappingEngine.tsx`, `TracingEngine.tsx`, `games.ts`

The previous Tapping engine spawned moving targets, expired unselected targets, introduced decoys, and could impose a countdown. It scored target hits, omissions, and decoy taps as motor/attention performance. The previous Tracing engine used a time limit for some support settings, required pointer movement to reach checkpoints, automatically completed at a coverage threshold, and reported path coverage as a score. Neither engine had a child-controlled finish/stop path or app-language-driven copy.

**Current slice — Tapping:** targets now remain visible until selected. There are no moving/expiring targets, decoys, countdowns, reaction-speed requirements, or scored trials. Children may select any number of targets and choose when to finish or stop. Native buttons provide keyboard and switch-compatible activation. The trace records target selections and the child's finish/stop choice as participation events only.

**Current slice — Tracing:** the visual path remains available without a timer or automatic completion threshold. Children may explore by pointer drawing or activate individual checkpoint buttons using keyboard, switch, or dwell input. They can restart, stop, or finish at any point. Checkpoint and drawing activity is descriptive participation evidence only; no path-accuracy, handwriting, grip, pressure, coordination, or fine-motor score is calculated.

Both engines now use the app's English/Albanian language setting for core child-facing instructions and controls. Catalog descriptions and category guidance have been revised to match the actual mechanics and avoid claims about motor improvement.

**Verification boundary:** rendered tests cover child-paced completion, stop paths, participation-only metrics, checkpoint button access, and catalog smoke flows. Runtime switch/dwell behavior, screen-reader announcements, device-specific pointer handling, report rendering, and supervised therapist/caregiver playthroughs remain open. These activities are not validated motor assessments or evidence of real-world transfer.

### P1 — action-imitation activity did not implement imitation

**Catalog entry:** `game-239`, “Action Words: Move & Copy”  
**Configured engine:** `tapping`  
**Sources:** `src/data/games.ts`, `src/components/game/engines/TappingEngine.tsx`

The catalog description and therapist prompt say the child selects action words and copies actions with their body. The configured TappingEngine does not implement that loop: it spawns moving visual targets and records taps, target omissions, and decoy selections. The “move and copy” theme changes the target icon/background only; it does not provide action-word choices, an imitation response, caregiver modeling, or evidence that a real-world action was attempted. Keeping this active would overstate what the activity does and what its trace can support.

**Disposition:** the entry was archived while it used TappingEngine. It is now restored with the dedicated `action-imitation` engine and the caregiver-supported activity described in `docs/gameplay/action-imitation-design.md`. The child chooses a movement, sees a visual model, may receive a caregiver model, and chooses whether to try, watch, ask for help, choose another action, take a break, or finish. Six movements include seated or reduced-range alternatives. No copying is required.

The trace distinguishes child-selected responses from caregiver-confirmed modelling. “I tried it” is a child-selected response, not verified movement. The activity records no scored trials or motor mastery and does not assess physical movement, imitation accuracy, movement quality, strength, coordination, or real-world transfer. Component tests cover the EN/SQ flow, caregiver event provenance, opt-out paths, and unscored completion. Runtime input-mode and therapist playthrough checks remain open.


**Focused follow-up — Sandy Shapes:** the catalog entry now routes to a distinct open-ended sand-picture activity rather than the shared choice flow. A child can add different shapes to a visual canvas, undo the last placement, and finish when ready. The app records shape additions/removals and completion as unscored participation; it explicitly does not claim to measure drawing, fine-motor control, shape recognition, creativity quality, or real-world sandbox play. Child-facing instructions and shape controls follow the app's EN/SQ language setting. Component tests cover composition, undo, completion evidence, and Albanian labels; the catalog engine smoke-test harness now exercises this path. This is the first of the five playground activity redesigns, not closure of the whole finding. **Still open:** Slide Fun, Bench Buddies, Swing Together, and See-Saw Balance remain on the shared choice-flow mechanics; they need their own purpose-matched interaction designs and rendered EN/SQ tests.


**Focused follow-up — Slide Fun:** the slide engine now routes to a dedicated turn-taking rehearsal rather than the shared four-scene choice flow. The child can request the next turn, watch the modeled friend, move the friend out of the slide area, advance through three climb steps, ask for help, wait at the top, choose when to slide, and optionally invite the friend to go next. The app records these in-app actions as unscored participation. The evidence explicitly states that the digital rehearsal does not observe a real playground, physical climbing/sliding, slide safety, waiting in a live queue, or turn-taking with another person. Child-facing copy and accessible button labels are EN/SQ. Component tests cover the state sequence, trace events, opt-in friend invitation, early finish after the simulated slide, and Albanian controls. This does not validate real-world safety judgement, patience, motor performance, or social competence. **Still open:** Bench Buddies, Swing Together, and See-Saw Balance remain on the shared choice-flow mechanics and require purpose-matched interaction designs and rendered EN/SQ tests.


**Focused follow-up — Bench Buddies:** the catalog entry now routes to a dedicated cooperative-play rehearsal instead of the generic choice sequence. The child can invite a modeled friend, accept the friend's activity idea or suggest an alternative, and add ideas to a shared pretend-play activity while the modeled friend contributes a companion idea. Quiet co-presence, personal-space choice, and a break remain valid paths; the activity does not require conversation or a completed social exchange. In-app actions are traced as unscored participation. The evidence explicitly says the app did not observe a real interaction or another person's response and does not score social skill, friendship, conversation, sharing, cooperation, communication, or mastery. Child-facing controls are EN/SQ, with component, integration, and catalog smoke coverage. **Still open:** Swing Together and See-Saw Balance remain on the shared choice-flow mechanics and need purpose-matched interactions and rendered EN/SQ tests.


### Swing Together — dedicated simulated rhythm and turn-choice routine

**Implementation:** `src/components/game/engines/SwingTogetherActivity.tsx`, routed by the `swings` theme in `PlaygroundEngine.tsx`.

The generic four-scene idea picker is replaced with a focused routine: choose a preferred movement pace (slow, steady, or still), start when ready, choose a gentle-push request or shared rhythm-counting option, pause/resume, stop, and optionally choose whether a modeled friend takes a turn. The swing illustration animates only during the active rhythm phase; calm mode suppresses the movement. Stopping is always available and does not require completing the routine.

The component includes English and Albanian child-facing copy and records the selected pace, pause/resume, rhythm choices, stop, and modeled turn choice. Completion remains participation-only (zero scored trials, errors, accuracy, and score). Evidence explicitly states that the app does not measure or observe physical swinging, balance, coordination, force, or playground safety; it does not score motor ability, rhythm accuracy, turn-taking, communication, or mastery.

**Verification boundary:** source-level component tests cover the dedicated route, pace selection, rhythm option, pause/resume, stop, modeled turn choice, early finish, and unscored completion. They do not establish usability with children, physical transfer, clinical benefit, or full runtime input-mode compatibility. See-Saw Balance remains on the legacy generic flow and is still open.


### See-Saw Balance — dedicated interactive lever-play simulation

**Implementation:** `src/components/game/engines/SeeSawBalanceActivity.tsx`, routed by the `seesaw` theme in `PlaygroundEngine.tsx`. Design and verification criteria: `docs/gameplay/seesaw-balance-design.md`.

The legacy four-scene choice picker has been replaced with an interactive lever model. The child selects a light or heavier character and places it at one of three distances from the pivot. The modeled friend has a fixed light character on the opposite side. The beam tilt is derived from the turning effect (weight × distance), and live text reports which side is lower or whether the arrangement is level. The child can move or change their character, accept or decline the modeled friend's suggested move, undo, reset, or finish at any time. The partner suggestion is optional and does not gate completion.

English and Albanian child-facing copy is included. All actions use native buttons, the diagram has an accessible name, and the current balance state is also announced as text. Calm mode suppresses visual tilt; reduced-motion preferences disable the transition. Completion records the final simulated arrangement and action trace as unscored participation only.

**Evidence boundary:** this is a simplified discrete lever model. It does not assess physical balance, strength, motor coordination, cooperation, communication, real playground safety, or transfer of learning. The modeled friend is deterministic, not a live peer. The activity is not a validated therapeutic intervention or clinical assessment.

**Verification status:** component tests cover routing, lever direction, equal-torque arrangements for light/heavier characters, friend suggestion, undo, early finish, and unscored evidence. CI and manual therapist playthrough remain pending. The design document contains the manual EN/SQ, calm-mode, keyboard, switch, reduced-motion, and evidence-review checklist.


### Follow-up — Action Words: Move & Copy

The archived `game-239` now uses a dedicated `action-imitation` engine rather than TappingEngine. The child selects from six simple movements (wave, clap/tap, reach, tap knees/table, touch shoulders/elbows, open/close hands). Each offers a seated or reduced-range alternative. A visual buddy demonstrates the movement; a caregiver can separately confirm that they modelled it. The child may select “I tried it”, watch only, ask for help, choose another movement, take a break, or finish. There is no fixed round count or pressure to copy.

The trace marks caregiver model confirmation as a caregiver event and child responses as child events. “I tried it” is only a child-selected response; the app does not observe movement. Completion remains unscored and explicitly disclaims imitation accuracy, motor ability, coordination, physical movement, and real-world transfer. English and Albanian copy, calm/reduced-motion behavior, native accessible controls, and a manual therapist checklist are included in `docs/gameplay/action-imitation-design.md`.

**Verification status:** component tests and CI are pending. The checklist is authored but has not been executed with a therapist or child.

### P1 — Intraverbal phrase choices must not be reported as spoken language

**Source:** `IntraverbalEngine.tsx`, `games.ts`

The former engine automatically spoke every prompt, accepted only visual word choices, and recorded those choices as correct/incorrect intraverbal trials. That evidence could not establish whether a child spoke, used AAC, pointed, or selected a visible option. Replaying the prompt was also incorrectly labelled as a model prompt.

**Current slice:** the activity is presented as phrase exploration. Audio playback is child-requested rather than automatic. Visible selections are recorded as child events, not scored trials; completion carries zero trials and no mastery threshold. Catalog guidance explicitly avoids requiring speech and states that the app does not verify spoken or spontaneous language.

**Remaining:** validate authored prompt quality and Albanian content, confirm how AAC activations are represented in the actual GamePlayer runtime, and conduct therapist/caregiver playthroughs. If a caregiver needs to document hearing a spoken response, that should be a separate, explicitly attributed caregiver observation—not inferred from a child selection.


### P1 — Listen activities must not claim auditory comprehension from visible-choice tasks

**Source:** `ListenEngine.tsx`, `games.ts`

The previous engine automatically spoke each direction while also showing the full written direction and visual choices. It recorded symbol selections as listening trials, and replaying the same instruction was incorrectly labelled as a model prompt. In addition, First Words and Action Words fell through to generic object-direction content.

**Current slice:** audio is now optional and child-requested. Replays are recorded as separate child events, not as model prompts. Evidence is described as multimodal direction choices, not listening. The catalog now states that written directions and pictures remain visible and does not claim to isolate auditory comprehension. First Words and Action Words receive theme-specific vocabulary sets, and authored directions are validated before use.

**Remaining:** review all authored direction packs for age-appropriate vocabulary and unambiguous steps; add Albanian prompt/label coverage; test with screen readers, AAC, switch/dwell and caregiver co-play; and validate the interaction in a real therapist playthrough. A correct visual selection must not be interpreted as proof that the child heard or understood speech.


### Social and Regulation — evidence and agency follow-up

**Social:** revised choices are now recorded as revisions within the same scene, so the final selected strategy is not inflated by ideas the child explored and then changed. The child can stop the activity at any point. Completion remains participation-only and does not establish real-world social performance. The engine's interface labels now follow the app language; authored scenario packs and dynamic scenario text still need a complete Albanian content pass.

**Regulation:** removed the automatic praise speech and the completion path that reported 100% success, scored every stage as correct, and populated regulation/interoception/executive-function skill metrics. Choices are now recorded as child-selected events with zero scored trials and no mastery claim. The app explicitly states that it does not observe body state, strategy use, or whether a selected strategy changed how the child felt. First/then options no longer include a sticker reward, and a child can stop at any point. Core child-facing prompts, options, and accessible names now have Albanian translations.

**Remaining:** review the authored social scenario packs for realistic, non-prescriptive alternatives; complete Albanian translation of all scenario content; validate screen-reader and AAC/switch/dwell interaction; and complete supervised therapist/caregiver playthroughs. These source changes do not establish clinical effectiveness or real-world transfer.


### Face Builder and Situation Feelings — open-ended exploration and evidence boundaries

**Face Builder:** the former component asked the child to match a mouth to a named emotion, marked alternatives wrong, used retry prompts and combo/reward effects, and reported emotional-awareness/visual-discrimination trials. It is now a face-creation activity: choose any mouth shape, revise it freely, or finish without choosing. Mouth shapes have descriptive visual names only; no emotion is assigned to a face. The trace records shape selection/revision as participation events, with zero scored trials and no emotion, personality, social-understanding, or internal-state inference. The catalog routes “Make a Face” to this dedicated engine and provides an adult prompt that explicitly prohibits emotion inference.

**Situation Feelings:** the former activity assigned one correct feeling to each scenario, marked other responses wrong, and reported emotional-awareness/perspective scores. It now asks how someone *might* feel, offers six feeling options plus “something else” and “not sure”, accepts every selection, and allows the child to revise before moving on or stop at any time. The trace records child-selected possibilities only; it does not observe anyone's actual internal state and has zero scored trials or mastery claims. The catalog routes “Feeling Stories” to this dedicated engine with adult guidance to accept multiple possibilities and never infer the child's actual feeling.

Both engines include core Albanian interface/story copy and regression tests for free choice, revision, stop/finish, accessible labels, and participation-only evidence. **Remaining:** validate all dynamic story copy and screen-reader/AAC/switch/dwell access at runtime, inspect report presentation of participation-only results, and complete supervised therapist/caregiver playthroughs. These changes do not establish emotional recognition, self-awareness, perspective-taking, or clinical effectiveness.


### P1 — Memory and Sound Memory: child-paced recall play

**Memory:** the former visual recall board switched automatically from preview to a single-position question after a fixed delay, without a child-controlled hide or replay route. It now keeps the familiar picture-recall structure but adds an explicit “Hide pictures now” action, a “Show pictures again” replay route during recall, and “Stop for now” in both phases. The preview remains predictable and the child can choose to hide early or request another look. Configured item counts are now respected within the adaptive support limit. Catalog guidance frames this as a short visual recall game, not a memory-capacity measure or clinical progress indicator.

**Sound Memory:** the former Simon-style tone game automatically played each sequence, used repeated errors as a trigger for replay, and reported auditory-memory accuracy/mastery metrics. It now presents short digital bell patterns, offers a child-requested replay at any time after listening, allows another attempt without punitive feedback, and provides a stop control throughout. It records tone playback, replay requests, bell selections, round completion, and stop as observable participation events only. Completion has zero scored trials, errors, accuracy, or mastery; the activity explicitly does not assess hearing, auditory processing, or memory ability. A “Rainbow Bell Echo” catalog entry now exposes the dedicated engine with adult guidance about comfortable volume and optional replay.

Both activities have English and Albanian child-facing controls. **Remaining:** test actual browser audio and volume behavior, AAC/switch/dwell and screen-reader operation, inspect saved trace/report rendering, and complete supervised therapist/caregiver playthroughs. These changes do not validate memory, hearing, auditory processing, or treatment outcomes.


### P1 — What's Missing must be child-paced and evidence-safe

**Source:** `WhatsMissingEngine.tsx`

The former activity automatically removed a picture after a difficulty-dependent timer, asked the child to identify it, dimmed incorrect options, and reported visual-closure/working-memory trials with accuracy and mastery thresholds. The child could not choose when to hide or replay the picture set, and an incorrect selection was recorded as an error.

**Current slice:** the child chooses when to hide the pictures, can request to see them again, may revise a selected possibility, and explicitly continues each round. Stopping is available during preview and recall. Choices are accepted as exploratory participation; the engine records hide/replay/selection/revision/finalization/stop events without scored trials, errors, accuracy, visual-memory ability, or mastery claims. Core instructions, item names, accessible choice labels, and controls follow the app's English/Albanian setting.

**Verification boundary:** rendered regression tests cover manual hide, choice revision, explicit continuation, stop during preview, and zero-score completion. Runtime AAC/switch/dwell and screen-reader review, report rendering, therapist-authored theme review, and supervised therapist/caregiver playthroughs remain open. This activity does not establish recall, visual closure, attention, or memory ability.


### P1 — What Comes Next? must be exploratory, child-led, and evidence-safe

**Source:** `PatternNextEngine.tsx`

The former engine advanced immediately after a correct selection, dimmed incorrect options, played corrective feedback, adapted distractors and hints based on errors, and converted repeated pattern selections into accuracy, prediction, and mastery metrics. This made a brief game interaction look like a formal assessment and did not give the child a clear chance to revise or decide when to continue.

**Current slice:** the child chooses a possible next item, can change that choice, can hear the pattern again, and explicitly continues or finishes. Stopping is available at any time. Choices are stored as descriptive participation events; no answer is marked right or wrong and no prediction, reasoning, pattern-recognition ability, or mastery score is calculated. The primary instructions and controls are available in English and Albanian.

**Verification boundary:** rendered regression tests cover choice revision, explicit continuation, finishing, stopping, and zero scored trials. AAC/switch/dwell and screen-reader review, report rendering, review of every theme's cultural/developmental appropriateness, and supervised therapist/caregiver playthroughs remain open. The activity does not establish pattern-recognition or prediction ability.


### P1 — Odd One Out should invite noticing, not enforce one hidden answer

**Source:** `OddOneOutEngine.tsx`

The previous activity authored one privileged “odd” item per set, disabled a child's alternative after an incorrect selection, delivered corrective feedback, and reported reasoning/categorization accuracy and mastery. Some picture groups can support more than one defensible observation depending on the feature a child notices, so a single hidden answer risks treating a reasonable interpretation as wrong.

**Current slice:** the activity is reframed as open-ended picture exploration. The child may choose any picture that stands out, revise the choice, request the prompt again, continue at their own pace, or stop. No picture is marked right or wrong. The engine records selections, revisions, prompt replay, continuation, and stop as participation events only, with zero scored trials, errors, accuracy, or mastery claims. Core controls are localized in English and Albanian.

**Verification boundary:** rendered tests cover free selection, revision, explicit continuation, early stop, full completion, Albanian controls, and zero-score metrics. Runtime AAC/switch/dwell and screen-reader review, authored theme/content review, report rendering, and supervised therapist/caregiver playthroughs remain open. The activity does not establish reasoning, categorization, or cognitive ability.


### P1 — Sequence should support child-created arrangements, not timed imitation or memory scoring

**Source:** `SequenceEngine.tsx`, `games.ts`

The previous engine automatically revealed a sequence on timers, hid steps, and required the child to reproduce the same order. Incorrect selections reset progress and contributed to accuracy, working-memory, sequencing, and mastery metrics. That interaction could not distinguish remembering, visual copying, motor access, familiarity, or a child's own interpretation of a routine.

**Current slice:** Sequence is now a child-led arrangement activity. All configured symbols remain available without a timed preview. The child can add steps, move any arranged step earlier or later, remove a step, and finish or stop at any time. The interface does not reveal a canonical answer or mark an order correct or incorrect. Catalog descriptions, category guidance, and skill labels now describe exploration and personal arrangement rather than imitation, independence, or memory performance. The engine records additions, moves, removals, and finish/stop as participation events only; completion carries zero scored trials, errors, accuracy, or mastery claims. Core controls and the existing symbol labels are available in English and Albanian.

**Verification boundary:** rendered tests cover adding, reordering, removing, finishing, early stopping, distinct authored symbols, daily-living pictograms, malformed length fallback, and Albanian copy. Runtime AAC/switch/dwell and screen-reader review, visual-symbol/content appropriateness, saved trace/report rendering, and supervised therapist/caregiver playthroughs remain open. A child-created arrangement does not establish sequencing ability, memory, executive function, independence, or real-world routine performance.

**Manual playthrough checklist:** see `docs/gameplay/sequence-design.md`.


### P1 — Sandy Shapes should be a revisable sandbox composition activity

**Source:** SandyShapesActivity.tsx

The previous interaction appended shapes to a linear row. Children could only undo the latest addition, so it did not support spatial composition or revisiting an earlier choice.

**Current slice:** the activity now presents a nine-position open sand canvas. Children can add repeated shapes, select and move any placed shape to an open position, remove a selected shape, and finish at any time, including with an empty or partial picture. These are open composition controls, not a hidden pattern or spatial-accuracy task. English and Albanian labels include accessible position names and selected states. The trace records placements, selection, movement, removal, and finish as descriptive participation events; completion has zero scored trials, errors, accuracy, or mastery claims.

**Verification boundary:** rendered regression tests cover adding, moving, removing, finishing with an empty picture, and participation-only evidence. Runtime keyboard/switch/dwell/AAC access, screen-reader announcement quality, device layout, saved trace/report review, and supervised therapist/caregiver playthrough remain open. The digital canvas does not measure drawing, fine-motor control, shape recognition, creativity quality, or real-world sandbox play.

**Manual playthrough checklist:** see docs/gameplay/sandy-shapes-design.md.


**Focused follow-up — Slide Fun child-paced controls:** the child no longer has to complete an automatic three-step climb before the top-of-slide choices appear. Each step remains an optional, capped interaction; the child explicitly chooses when to move to the top scene. A localized “Stop for now” control is available throughout the rehearsal, including the queue and climbing stages. Stopping records the current phase and prior choices as an incomplete, participation-only result with zero trials, errors, accuracy, or score. The trace still describes a digital rehearsal only; it does not establish real-world turn-taking, physical movement, patience, safety judgement, or motor ability. Rendered tests cover leaving the climb by choice, stopping mid-activity, zero-score evidence, and Albanian stop copy. Runtime AAC/switch/dwell, screen-reader, report replay, and supervised therapist/caregiver playthroughs remain open.
