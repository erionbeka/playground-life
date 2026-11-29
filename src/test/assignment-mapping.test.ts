import { describe, expect, it } from "vitest";
import { mapAssignment } from "@/context/ApiAppProvider";

const monthlyPlan = {
  weekNumber: 1,
  objective: "Practice shared play",
  rationale: "A short, flexible activity",
  progressionDecision: "hold" as const,
  supportLevel: "moderate" as const,
  sessionLengthMinutes: 10,
  adultSupport: "co-play" as const,
  familyGuidance: ["Follow the child's lead"],
  successMarkers: ["The child explores a choice"],
};

function assignmentRow(planField: "monthlyPlan" | "monthly_plan") {
  return {
    id: "assignment-1",
    child_id: "child-1",
    type: "homework",
    game_ids: ["game-003"],
    difficulty: "easy",
    mode: "single",
    notes: "",
    due_date: "2026-12-01",
    created_at: "2026-11-29T00:00:00.000Z",
    status: "pending",
    results: [],
    skill_focus: ["social"],
    therapist_approval: "approved",
    [planField]: monthlyPlan,
  };
}

describe("mapAssignment", () => {
  it.each(["monthlyPlan", "monthly_plan"] as const)(
    "preserves the family session plan from %s API payloads",
    (field) => {
      const assignment = mapAssignment(assignmentRow(field));

      expect(assignment.monthlyPlan).toEqual(monthlyPlan);
    }
  );
});
