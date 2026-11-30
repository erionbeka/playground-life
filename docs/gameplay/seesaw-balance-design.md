# See-Saw Balance — activity design and verification

## Purpose

An original, child-directed digital play activity that makes a simple lever relationship visible through exploration. It combines cause-and-effect play with optional modeled-partner collaboration. It is not a clinical assessment, motor exercise, or safety-training activity.

## Core interaction

- The modeled friend begins on the right side at distance 2 from the pivot with weight 1.
- The child chooses a light (weight 1) or heavier (weight 2) character and places it on the left at distance 1, 2, or 3.
- The beam angle responds to the difference between the two turning effects:
  - child side: child weight × child distance
  - friend side: friend weight (1) × friend distance
- Equal turning effects produce a level beam. A larger turning effect lowers that side.
- The child can move their character one position closer to or farther from the pivot, change its weight, accept a modeled friend's suggested position, decline the suggestion, undo a change, reset the arrangement, or finish at any time.
- The modeled friend's suggestion selects a position that moves the simulated turning effects toward equality within the available three-position range. It is an optional suggestion, not a required correct answer.

## Interaction and accessibility

- All actions are ordinary labelled buttons; no drag-only interaction is required.
- Touch, keyboard activation, switch scanning, and assistive-technology activation use the same native button controls.
- The diagram has an accessible name and a live text description of which side is lower or whether the beam is level.
- The beam updates directly to the new angle rather than running a continuous swing animation; calm mode holds it level while keeping the text description accurate. This avoids requiring motion for the core feedback.
- English and Albanian child-facing copy is provided in the component.
- Undo and reset preserve child agency; finishing is always available, including before placing a character.

## Evidence and interpretation

The session trace records in-app actions and the final simulated arrangement. Completion metrics remain unscored: zero trials, correct trials, errors, accuracy, and score. Therapist-facing observations describe the model's state only.

The activity does not observe or assess physical balance, strength, motor coordination, cooperation, communication, real-world seesaw use, playground safety, or transfer of learning. A balanced digital arrangement must never be interpreted as evidence of a child's physical ability.

## Acceptance checks

### Automated component coverage

- [ ] Dedicated route is rendered instead of the legacy generic scene picker.
- [ ] Light character at distance 2 balances the modeled friend at distance 2.
- [ ] Heavier character at distance 1 balances the modeled friend at distance 2.
- [ ] Moving either character changes the simulated tilt and the live text status.
- [ ] Accepting a friend suggestion changes the modeled partner's position and can move the arrangement toward balance.
- [ ] Declining a suggestion leaves the arrangement unchanged.
- [ ] Undo restores the previous arrangement; reset returns to the initial arrangement.
- [ ] Early finish, including before placing a character, produces unscored participation evidence.
- [ ] English and Albanian labels render; keyboard and switch activation work through native buttons.
- [ ] Calm mode is checked in the running application; confirm the beam remains still while text feedback stays accurate.

### Manual therapist playthrough

1. Open See-Saw Balance in English. Confirm the child sees a seesaw, a modeled friend, and a clear first action.
2. Place a light character in the middle. Confirm the beam is level.
3. Move the character farther away. Confirm the child's side lowers.
4. Accept the friend's suggestion. Confirm the friend moves and the beam updates.
5. Undo. Confirm the prior arrangement returns.
6. Change to the heavier character and place it near the pivot. Confirm the beam balances with the friend in the middle.
7. Decline a friend suggestion. Confirm no arrangement change occurs.
8. Reset, finish immediately, and finish after exploring. Confirm each path is possible and does not generate a score.
9. Repeat in Albanian, calm mode, keyboard-only, switch scanning, and with reduced motion enabled.
10. Review the saved therapist evidence. Confirm it describes simulated choices only and makes no claim about physical or social ability.

## Known limits

This is a deliberately simplified, discrete three-position lever model. The friend is a deterministic modeled partner, not a live peer. The simulation does not represent body mass, acceleration, friction, real equipment dimensions, or real-world safety. A therapist should decide whether and how to use it within an individual child's plan.
