# Child profile presentation

**Status:** Implemented presentation rule

## Rule

Child profiles are identified with readable text and functional controls, not emoji avatars or character-like identity markers.

This applies to:
- Therapist child cards and child profile editing.
- The family-facing child dashboard header and assignment context.
- The child-facing session-completion screen.

## Rationale

An avatar can unintentionally become a salient identity cue. Some children may fixate on a visual representation or experience it as an unwanted representation of themselves. Playground Life therefore does not require or display a symbolic avatar for a child profile. This is a design choice, not a claim that all autistic or neurodivergent children respond the same way.

## Compatibility

The existing `avatar` field remains in the current child data contract for compatibility with stored records and API payloads. The therapist UI no longer offers avatar selection, and child-facing/therapist child-profile views do not render that field. When an existing child profile is edited, its legacy value is preserved rather than overwritten.

Family-member identity is shown by name in the family-facing child view, without emoji avatar decoration.

## What this rule does not prohibit

Emojis or pictograms that are the actual learning stimulus in a game (for example, matching an animal, identifying an object, or sorting shapes) are activity content, not child identity markers. AAC symbols and functional visual supports also remain available where they serve a communication or learning purpose. Those visuals should be chosen for the task and the child's access needs, not used to label who the child is.

## Maintenance

If a new child-facing screen is added, do not render `child.avatar` or introduce a default child avatar. Prefer the child's name and clear, predictable layout. Keep the legacy data field until a separately reviewed API/database migration removes it safely.
