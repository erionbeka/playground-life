# Therapist and QA playthrough checklist

**Purpose:** a repeatable manual usability and technical verification protocol for Playground Life activities.  
**Status:** checklist authored; no activity is marked runtime-verified until a tester records the build, activity, input method, result, and evidence.  
**Important:** this is not a clinical assessment, validated instrument, or evidence of treatment efficacy.

## 1. Test session record

Complete one record for every activity and input method tested.

| Field | Record |
|---|---|
| Build / commit | |
| Date and tester role | |
| Activity ID and displayed name | |
| Engine and authored variant/config | |
| App language (EN / SQ) | |
| Device, OS, browser, viewport | |
| Input path (touch / mouse / keyboard / switch / dwell / AAC / caregiver-supported) | |
| Calm mode / reduced motion / sound settings | |
| Child-facing content reviewed by | |
| Assignment ID and child test profile (synthetic unless consented pilot) | |
| Result ID / submission ID | |
| Trace available? | Yes / No / Not expected |
| Therapist review / replay result | |
| Defect links and severity | |

Do not enter identifiable child information into development or QA environments. Use synthetic profiles unless the clinic has approved the environment, consent, access controls, and data-handling process.

## 2. Universal checks — every activity

### Before play
- [ ] Activity name, purpose, and instructions match the actual interaction shown.
- [ ] The activity opens from its intended assignment and cannot access another child's assignment.
- [ ] The child can understand what to do without relying only on color, sound, or an adult reading hidden instructions.
- [ ] EN and SQ are both checked; no clipped, untranslated, stale, or mixed-language child-facing copy.
- [ ] Controls have clear accessible names, visible focus, and adequate target size.
- [ ] No unsupported age suitability, response-mode, mastery, or clinical claims are shown.
- [ ] The adult/therapist prompt supports modelling and waiting without prescribing compliance.

### During play
- [ ] The child can pause and resume without losing valid progress.
- [ ] The child can stop or exit without being framed as failing.
- [ ] Help, break, no/stop, and alternative participation are available where appropriate to the activity.
- [ ] The child can request repetition or replay of an instruction where listening or memory load is involved.
- [ ] Feedback describes the activity state; it does not shame, rank, threaten, or imply a diagnosis.
- [ ] No pressure timer, countdown urgency, leaderboard, punitive error, or competitive ranking is introduced.
- [ ] Undo, revision, or a safe way to change a choice is available where the mechanic permits it.
- [ ] Calm mode, sound controls, and reduced-motion settings behave as labelled.
- [ ] Layout remains usable at the tested viewport and with browser zoom/text scaling.

### Completion and evidence
- [ ] Completion occurs only through the activity's real completion path.
- [ ] Closing, pausing, or abandoning the activity does not create a false completed result.
- [ ] Repeated submit/retry does not create duplicate results.
- [ ] The saved result is linked to the correct assignment, child, activity, and submission.
- [ ] Metrics represent observable in-game actions and retain their original units.
- [ ] Unscored/open-ended activities remain unscored; participation is not converted into accuracy or mastery.
- [ ] Trace events have meaningful names, timestamps/order, and enough context to interpret the child's actions and offered support.
- [ ] Missing/partial/legacy trace data is presented honestly; no replay is fabricated.
- [ ] Therapist review opens the exact saved session/result and shows the same evidence that was persisted.
- [ ] Dashboard/PDF summaries do not invent values for missing fields or combine unlike measures.

## 3. Input and participation matrix

Run each applicable path independently; a shared GamePlayer control does not prove an engine works with that input.

| Path | Verification |
|---|---|
| Touch | All targets activate reliably; dragging/placement does not require precision beyond the intended task; scrolling does not trigger an action. |
| Mouse / trackpad | Hover is never the only source of information; click and drag targets remain usable. |
| Keyboard | Logical tab order; visible focus; Enter/Space activation; no keyboard trap; Escape behavior is safe and predictable. |
| Single switch | Scan order is understandable; pause/resume works from the switch; activation is not double-counted; excluded controls do not accidentally activate a scanned item. |
| Dwell | Dwell target is visible; timing is configurable or appropriate; accidental activation can be avoided; pause/exit remain reachable. |
| AAC | Core words and sentence strip are localized; selecting words does not unexpectedly submit or advance; stop/no/help/break remain available; speech output matches the displayed language. |
| Gesture / pointing | A non-touch gesture or pointing response is accepted only where it is actually implemented; do not claim support based on a generic metadata flag. |
| Caregiver co-play | Adult can model, take turns, or provide access support without taking away child agency; adult actions are not misattributed as child responses. |

Mark a path **not applicable** only with a short reason tied to the activity objective and implementation. Do not mark it passed because the shared wrapper displays a control.

## 4. Engine-family playthroughs

Use the universal checks above plus the activity-specific prompts below. Test every active catalog variant/config, not only one representative screen, before declaring an engine family complete.

| Engine family | Activity-specific checks |
|---|---|
| Playground / open play | Child-directed exploration works; no hidden target model or correctness score; child can change direction and finish voluntarily. |
| Matching | Card identity and pair rules are unambiguous; selected/revealed states are accessible; replay/preview support does not introduce pressure. |
| Sorting | Every item has a defensible destination where correctness is used; open collection mode accepts child-directed placement and revision without scoring it. |
| Sequence / pattern | Order is meaningful and unambiguous; more than one valid sequence is handled or explained; replay and restart are available. |
| Counting | Object placement and quantity prompts match; undo remains available; the UI does not claim independent counting from taps alone. |
| Memory / sound memory | Preview, replay, and delay are controllable; sound has a visual equivalent where appropriate; no urgency countdown. |
| Tapping | Targets are large and stable enough; speed does not create reaction pressure; distractors and motion can be reduced. |
| Building / tracing | Placement and path tolerances are usable; move/remove/undo are clear; open construction is not judged against a hidden template. |
| Recognition / odd-one-out | Stimuli and answer set match the prompt; multiple defensible answers are accepted or the prompt is revised. |
| Listening / echoic / intraverbal | Vocal response is not silently required where the objective allows AAC, gesture, pointing, or another equivalent response; replay and opt-out work. |
| Sentence builder / comment / choice request | Communication choices are meaningful; no/stop/help/break and alternative communication are respected; adult expansion is not recorded as the child's utterance. |
| Social / social story | Choices are not scored as good/bad social ability; consequences are framed as possibilities; child can revise, choose another path, or take a break. |
| Situation feelings / face builder | Pictures are not treated as proof of anyone's internal emotional state; diverse presentations and context are handled respectfully. |
| Regulation | Child controls whether to participate and which support to try; calmness is not a required outcome and a break is not a failure. |
| Flexible thinking | Prompts and answer sets are checked for ambiguity; alternatives are accepted when defensible; no single arbitrary answer is presented as the only adaptive response. |

## 5. Pilot activity notes

Record these additional checks for the first pilot set:

- [ ] **Building — open scenes:** Garden, City, and Ocean World each render their own objective and piece tray; any available piece can be placed in an empty cell; undo and explicit finish work; result remains participation-only.
- [ ] **Counting Picnic:** all three scenes use one-at-a-time placement; target quantity matches the prompt; undo remains available after target is reached and before continuing; EN/SQ item names and plurals are correct; result does not claim spoken counting or real-world mastery.
- [ ] **Sorting — Playroom Collections:** any item can be placed in any collection; earlier placements can be selected, moved, and undone; review allows unplaced items; no correctness score is recorded.
- [ ] **Social Story:** each choice shows its authored consequence; branch navigation follows the chosen route; a choice can be revised before continuing; the trace records route and revision; no social-ability score is produced.

## 6. Evidence review protocol

For each tested activity, compare the same session at three points:

1. **In-game:** note the actual child-facing action and the support offered.
2. **Persisted result:** verify assignment/result identity, metrics, trace events, timestamps, and completion status in the saved record.
3. **Therapist review:** open that exact session; compare the visible replay/summary and exported report with the persisted record.

Record discrepancies as defects. Do not repair a missing trace by inferring what the child probably did. A summary-only result is acceptable only when clearly labelled and when the activity's instrumentation does not promise a replay trace.

## 7. Stop / escalation criteria

Stop the playthrough and log a blocking defect if:
- a child can enter another child's data or an assignment boundary is crossed;
- a false completion or duplicate result is persisted;
- an activity cannot be paused/exited safely;
- a switch/AAC path traps the child or prevents communication of no/stop/break;
- adult input is attributed to the child;
- the UI presents unsupported clinical, age, mastery, or response-mode claims;
- the saved result or therapist replay belongs to a different session.

Do not use the activity in a clinic pilot until blocking defects are fixed and the clinic has approved consent, data protection, access, retention, backup/restore, and operational procedures.

## 8. Sign-off

| Review area | Status (Pass / Fail / N/A) | Evidence / issue links | Reviewer / date |
|---|---|---|---|
| Content and EN/SQ copy | | | |
| Touch and pointer | | | |
| Keyboard | | | |
| Switch scanning | | | |
| Dwell | | | |
| AAC | | | |
| Caregiver co-play | | | |
| Calm mode / reduced motion / sound | | | |
| Completion and persistence | | | |
| Trace and therapist replay | | | |
| Report accuracy | | | |
| Clinic safety / consent / data handling | | | |

**Sign-off means only that the recorded checks passed for the named build, activity, configuration, device, and input path. It is not clinical validation.**
