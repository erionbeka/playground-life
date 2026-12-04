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

  it("derives session events from the persisted trace when no separate event list is supplied", () => {
    const trace = {
      gameId: "game-003",
      startedAt: 100,
      endedAt: 200,
      trials: [],
      events: [
        { at: 30, type: "choice_made", source: "child" },
        { at: 60, type: "caregiver_prompt", source: "caregiver", detail: "gesture" },
      ],
    };
    const assignment = mapAssignment({
      ...assignmentRow("monthlyPlan"),
      results: [{
        gameId: "game-003",
        completedAt: "2026-12-04T10:00:00.000Z",
        durationSeconds: 35,
        score: 80,
        interactions: 5,
        metrics: { trace },
      }],
    });

    expect(assignment.results[0].trace).toEqual(trace);
    expect(assignment.results[0].sessionEvents).toEqual(trace.events);
  });

  it("preserves therapist session evidence and derives completed games from review status", () => {
    const trace = {
      gameId: "game-003",
      startedAt: 100,
      endedAt: 200,
      trials: [{ at: 20, stimulus: "red circle", correct: true, latencyMs: 300, positionIndex: 0, choiceCount: 2, prompted: false }],
      events: [{ at: 30, type: "choice_made", source: "child" }],
      schemaVersion: "1.0",
      provenance: { engine: "matching", contentVersion: "v1.2.0", activityId: "game-003" },
    };
    const insights = [{ kind: "independence", tone: "good", label: "Independent choices", detail: "Most choices were independent." }];
    const sessionEvents = [{ type: "choice_made", at: 30 }];
    const row = {
      ...assignmentRow("monthlyPlan"),
      game_ids: ["game-003", "game-004", "game-005"],
      results: [
        {
          id: "result-pending",
          submissionId: "submission-pending",
          reviewStatus: "pending",
          submittedByRole: "parent",
          gameId: "game-003",
          completedAt: "2026-12-04T10:00:00.000Z",
          durationSeconds: 35,
          score: 80,
          interactions: 5,
          metrics: {
            completedSuccessfully: true,
            trials: 4,
            correctTrials: 3,
            accuracy: 75,
            attentionSpan: 8,
            trace,
            insights,
            sessionEvents,
          },
        },
        {
          id: "result-rejected",
          reviewStatus: "rejected",
          gameId: "game-004",
          completedAt: "2026-12-04T10:05:00.000Z",
          durationSeconds: 20,
          score: 40,
          interactions: 3,
          metrics: {},
        },
        {
          id: "result-accepted",
          reviewStatus: "accepted",
          gameId: "game-005",
          completedAt: "2026-12-04T10:10:00.000Z",
          durationSeconds: 45,
          score: 90,
          interactions: 6,
          metrics: {},
        },
      ],
    };

    const assignment = mapAssignment(row);
    const pending = assignment.results.find((result) => result.id === "result-pending");

    expect(pending).toMatchObject({
      submissionId: "submission-pending",
      reviewStatus: "pending",
      submittedByRole: "parent",
      completedSuccessfully: true,
      trials: 4,
      correctTrials: 3,
      accuracy: 75,
      attentionSpan: 8,
      trace,
      insights,
      sessionEvents,
    });
    expect(assignment.completedGames).toEqual(["game-003", "game-005"]);
    expect(assignment.results.find((result) => result.id === "result-rejected")?.reviewStatus).toBe("rejected");
  });
});
