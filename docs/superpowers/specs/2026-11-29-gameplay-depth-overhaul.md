# Gameplay Depth Overhaul

**Date:** 2026-11-29  
**Status:** Working design; implementation proceeds in independently testable batches

## Product goal

Make Playground Life's built-in and therapist-authored activities feel like thoughtfully designed play experiences, not thin wrappers around a prompt and a row of buttons. Every activity should have a meaningful play loop, a recognizable purpose, a satisfying response to the child's action, and a natural reason to continue.

The target is not "more animation". It is deeper interaction, stronger world feedback, richer content variation, and better therapeutic usability while keeping the child in control.

## Ground truth and constraints

- The current runtime already has an explicit engine registry in `src/components/game/GameEngineView.tsx` covering the declared `GameEngine` union. Do not repeat the obsolete claim that most engines are unwired.
- The current codebase has distinct engines for matching, sorting, recognition, counting, memory, sequencing, motor interaction, construction, pretend play, communication, social reasoning, regulation, stories, and flexible thinking. Preserve those distinctions.
- Keep `EngineProps` and the existing GamePlayer completion/persistence boundary compatible unless a separately tested migration is justified.
- Keep AAC, switch/dwell/keyboard access, caregiver co-play, localization (English/Albanian), reduced-motion, calm mode, pause/exit, and sensory controls.
- No diagnosis-based branches. Adapt only from the configured game difficulty, support level, readiness, and explicit therapist choices.
- No forced timers, leaderboards, competitive rankings, punishment, shaming, or lose states.
- A child may stop, ask for help, ask for a break, communicate "no", or choose an alternative. These are meaningful communication outcomes, not failures.
- Do not reproduce proprietary assessment items, copyrighted therapy worksheets, protocol codes, or clinical scoring systems. Activities are original guided play informed by established practice, not validated assessments.
- Do not turn every activity into a right/wrong quiz. Communication, regulation, pretend play, social exploration, and open-ended play can have multiple valid outcomes.

## Design principles

### 1. A real play loop

Each activity needs a loop that can be described in one sentence:

**Notice a situation → make a meaningful choice/action → the play world responds → the child sees what changed → a new beat becomes available.**

A correct answer followed by a generic sparkle is not enough. The child's action should change the scene, solve a small problem, build something, reveal something, or influence what happens next.

### 2. One primary mechanic, with depth

Each game should have one clear mechanic and introduce variation through:
- changing objects, scenes, goals, and layouts;
- gradually increasing the number or similarity of choices;
- multi-step goals where appropriate;
- optional hints, models, and partial scaffolds;
- alternate response modes and meaningful co-play turns.

Avoid adding unrelated mini-mechanics just to make a game look busy.

### 3. Delight with restraint

Use anticipation, object movement, scene changes, collection, construction, sound, and gentle celebration. Keep animation brief and purposeful. Respect calm mode and OS reduced-motion preferences. Sound is optional and never required to understand the activity.

### 4. Multiple ways to participate

Where clinically and contextually appropriate, accept speech, AAC, pointing, touch, switch, gesture, eye-gaze-compatible scanning, or caregiver-supported selection as equivalent participation routes. Never require speech as the only valid response.

### 5. Honest learning evidence

Record what actually happened: stimulus, available choices, selected response, prompt/model, support used, retries, and completion. Distinguish:
- correct/incorrect discrimination trials;
- independent vs prompted responses;
- accepted functional communication;
- open-ended exploration and child-led choices.

Do not manufacture accuracy for activities with no objectively correct answer. Do not infer emotion, intent, attention, or clinical progress from a tap. Keep therapist-facing interpretation tied to observable session evidence.

### 6. Real-world connection

Each activity may offer a short optional bridge to physical play or daily life (for example, sort real socks after a digital sorting game). It must be an invitation, not homework pressure, and must not claim generalization occurred unless observed and recorded.

## Activity design families

The game catalog should be classified by its dominant play mechanic, not just by skill labels:

| Family | Core loop | Suitable evidence |
|---|---|---|
| Visual discrimination and matching | Inspect, compare, pair, reveal | Target, choice set, correct match, prompt, retries |
| Categorization and flexible sorting | Explore an item, choose a home, see the scene reorganize | Item, category choices, selected category, prompt |
| Sequencing and cause/effect | Arrange or perform steps, watch the outcome | Step order, model use, independent steps |
| Memory and listening | Attend to a changing scene or sound, recall/reconstruct | Presented stimuli, delay, response, support |
| Construction and spatial play | Select/place/rotate pieces to build a visible goal | Piece, placement, model/support, completion |
| Motor and tracing | Move through a path or target space with usable feedback | Path/target, movement trace where appropriate, completion; never infer motor quality from raw coordinates alone |
| Communication and AAC | Choose what to express and how; the environment responds to the message | Communicative function, selected symbol/action, access method; accept all valid modes |
| Social and story play | Explore a situation, choose or compose a response, see consequences | Situation, chosen action, adult support; allow multiple valid answers |
| Regulation and co-regulation | Choose a strategy or sensory adjustment, try it, reflect/continue/stop | Strategy offered/chosen and child's explicit choice; no emotion inference |
| Open-ended pretend play | Create, experiment, narrate, and share | Child-led actions and interaction trace, not accuracy |

## Shared engine toolkit

Build composable systems rather than one universal shell that flattens all activities:

- **Scene model:** typed scene objects, positions, states, and transitions; deterministic state transitions testable without rendering.
- **Round/goal model:** explicit optional objectives and progress; open-ended activities may have no fixed round count.
- **Feedback vocabulary:** acknowledge, reveal, connect, model, invite, and gently redirect. Avoid "wrong" or red error states in child-facing copy.
- **Support ladder:** wait time, visual cue, reduced field, model, guided choice, and optional repeat. Support can be configured and faded without hiding the child's available response modes.
- **Sensory contract:** reduced-motion and calm-mode-aware animation; sound and haptics optional; no flashing or sudden full-screen effects.
- **Evidence adapter:** typed event/trial records aligned with the actual mechanic, preserving existing trace persistence.
- **Content packs:** scenes, objects, goals, and variations separated from mechanics so a strong engine can support multiple original activities without repetitive content.
- **Localization:** all child-visible strings and therapist prompts localized; content packs must not silently fall back to English for Albanian.

Do not require every engine to adopt every primitive. A memory game needs recall state; a pretend-play engine needs world state; AAC needs communicative intent and response-mode equivalence.

## Candidate deeper mechanics

These are design directions to validate against the existing catalog before implementation:

- **Matching:** move beyond static pairs with "find the partner in a scene", shadow/outline matching, object-to-use matching, and reveal-the-picture progressions. Keep one task demand per round.
- **Sorting:** items travel into meaningful places and the environment changes (park cleanup, packing a bag, setting a table); categories remain visually and verbally clear.
- **Sequencing:** child places steps into a real routine and then sees a short animated consequence; allow alternate valid sequences where the context supports them.
- **Counting:** count objects to satisfy a visible goal (feed a group, fill a tray, prepare seats), with one-to-one correspondence and optional number line / audio / visual models.
- **Memory/listening:** show a scene that changes, then let the child restore or identify what changed; allow adjustable exposure and replay.
- **Building/tracing:** pieces and paths have physical affordances, snapping/guide options, and visible construction outcomes; support stylus, touch, switch-friendly alternatives.
- **Communication:** build a tiny interactive world that responds to requests, comments, help, break, refusal, and turn-taking. A request is successful when the message is understood, not when the child uses a preferred modality.
- **Social/story:** branching everyday scenarios with more than one acceptable choice, no moralized "good child" answer, and optional adult discussion prompts.
- **Regulation:** let the child choose from available strategies, control intensity, and stop; never require a breathing exercise or claim to detect calmness.
- **Open play:** give children materials, roles, and cause/effect tools to make something, not an arbitrary sequence of taps.

## Catalog audit required before broad implementation

Create a row for every active built-in game and therapist-authored engine family with:
- id, title, engine, skill/learning goal, content source/config shape;
- primary mechanic and expected play loop;
- valid response modes and access requirements;
- adaptation inputs actually consumed;
- child-facing feedback and progression;
- trace/evidence semantics;
- localization completeness;
- sensory/reduced-motion behavior;
- current automated test coverage;
- severity and proposed change.

Audit outcomes:
- **P0:** broken/unreachable mechanic, incorrect scoring/evidence, inaccessible required interaction, or unsafe sensory behavior.
- **P1:** placeholder-like mechanic, wrong/ambiguous content, misleading learning claim, missing meaningful response feedback, or missing core accessibility.
- **P2:** low variation, weak progression, repetitive presentation, localization/content polish.
- **Keep:** already strong and regression-sensitive; do not rewrite for uniformity.

Do not assume an engine is shallow from its name. Inspect its code, configs, tests, and actual rendered flow.

## Quality gates

A game is not "done" because it renders or calls `onComplete`. For each changed activity, tests should establish:

1. The goal and first action are discoverable.
2. The primary action changes meaningful game state.
3. The game offers more than one meaningful beat where the learning goal requires it.
4. Feedback matches the action and is not only decorative.
5. Support/difficulty changes the actual task, not just a label.
6. Child-facing language is non-shaming and localized.
7. AAC/alternate access routes remain valid.
8. Calm mode and reduced motion remove unnecessary movement without removing information.
9. Completion fires once and evidence reflects actual interactions.
10. Pause, stop, retry, and save behavior remain intact.

Test mechanics as pure state transitions where possible, then test representative rendered interactions and full GamePlayer persistence. Add catalog-wide guards for engine mapping, content completeness, and localization. Avoid brittle tests that merely assert the presence of a heading or emoji.

## Delivery strategy

1. **Audit and baseline:** inventory every active game and engine; run existing game-specific tests; identify the weakest real play loops and any misleading evidence.
2. **Shared foundations:** add only the reusable scene/state, feedback, support, sensory, and evidence primitives justified by the audit. Preserve current engine APIs.
3. **Pilot a vertical slice:** choose 2–3 high-impact activities from different mechanic families; redesign each end-to-end and validate with the same quality gates.
4. **Engine batches:** improve the remaining activities in coherent groups, with a focused PR and green CI between batches.
5. **Catalog/content pass:** remove duplicate or placeholder content, improve variation and localization, and add catalog-wide quality guards.
6. **Clinic validation:** prepare a therapist playthrough checklist and collect usability feedback before making clinical effectiveness claims.

## Explicit non-goals

- Replacing all engines with one generic game engine.
- Making every activity competitive, timed, scored, or pass/fail.
- Treating emoji count, animation count, or visual complexity as game quality.
- Adding camera/face/emotion analysis as a prerequisite for better gameplay.
- Changing auth, assignment, result persistence, or clinic data boundaries as part of a game-feel pass.
- Claiming a game treats autism, measures a diagnosis, or validates a clinical instrument.
