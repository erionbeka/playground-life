import { describe, expect, it } from "vitest";
import type { Child, HomeworkAssignment } from "@/context/AppContext";
import { allGames } from "@/data/games";
import { emptySkillProfile } from "@/lib/skills";
import { analyzeMonthlyPlanWeekOutcome, getAcceptedGameResults, getPersonalizationSummary } from "@/lib/personalization";

function assignmentWithResults(results: Array<Record<string, unknown>>, gameIds = ["game-1"]) {
  return {
    id: "assignment-1",
    childId: "child-1",
    type: "homework",
    gameIds,
    difficulty: "easy",
    mode: "shared",
    notes: "",
    dueDate: "2026-11-20",
    createdAt: "2026-11-14T10:00:00.000Z",
    status: "completed",
    completedGames: gameIds,
    therapistApproval: "approved",
    skillFocus: ["attention"],
    results,
    monthlyPlan: {
      weekNumber: 1,
      objective: "Practice attention",
      rationale: "Build consistency",
      progressionDecision: "hold",
      supportLevel: "moderate",
      sessionLengthMinutes: 12,
      adultSupport: "co-play",
      familyGuidance: [],
      successMarkers: [],
    },
  } as unknown as HomeworkAssignment;
}

describe("reviewed game-result evidence", () => {
  it("does not treat pending or rejected submissions as mastered games", () => {
    const child = {
      id: "child-1",
      name: "Test child",
      avatar: "kid",
      age: 6,
      notes: "",
      familyMembers: [],
      diagnosis: undefined,
      personalizationProfile: {
        preferredStyle: "mixed",
        communicationLevel: "phrases",
        reinforcementType: "social-praise",
        promptLevel: "verbal",
        transitionDifficulty: "moderate",
        interests: [],
        strengths: [],
        supportNeeds: [],
        sensoryPreferences: [],
        triggerPatterns: [],
        regulationSupports: [],
        clinicalRatings: {
          communicationSupport: 3,
          regulationSupport: 3,
          transitionSupport: 3,
          promptDependence: 3,
          reinforcementResponse: 3,
        },
        clinicalRatingHistory: [],
      },
      therapyGoals: [],
      skillProfile: emptySkillProfile(),
      progressionSettings: {
        autoAdvance: true,
        approvalRequired: true,
        recommendedDifficulty: "easy",
        maxDifficulty: "hard",
      },
    } as Child;
    const assignment = assignmentWithResults([
      { id: "pending", gameId: "game-1", completedAt: "2026-11-14T09:00:00.000Z", durationSeconds: 60, score: 90, interactions: 5, reviewStatus: "pending" },
      { id: "rejected", gameId: "game-2", completedAt: "2026-11-14T10:00:00.000Z", durationSeconds: 60, score: 95, interactions: 5, reviewStatus: "rejected" },
    ], ["game-1", "game-2"]);
    const summary = getPersonalizationSummary(child, [assignment]);

    expect(summary.masteredGameIds).toEqual([]);
    expect(summary.completedGamesCount).toBe(0);
  });

  it("does not infer game preferences from free-text notes or diagnosis", () => {
    const child = {
      id: "child-1",
      name: "Test child",
      avatar: "kid",
      age: 6,
      notes: "",
      familyMembers: [],
      diagnosis: undefined,
      personalizationProfile: {
        preferredStyle: "mixed",
        communicationLevel: "phrases",
        reinforcementType: "social-praise",
        promptLevel: "verbal",
        transitionDifficulty: "moderate",
        interests: [],
        strengths: [],
        supportNeeds: [],
        sensoryPreferences: [],
        triggerPatterns: [],
        regulationSupports: [],
        clinicalRatings: {
          communicationSupport: 3,
          regulationSupport: 3,
          transitionSupport: 3,
          promptDependence: 3,
          reinforcementResponse: 3,
        },
        clinicalRatingHistory: [],
      },
      therapyGoals: [],
      skillProfile: emptySkillProfile(),
      progressionSettings: {
        autoAdvance: true,
        approvalRequired: true,
        recommendedDifficulty: "easy",
        maxDifficulty: "hard",
      },
    } as Child;

    const baseline = getPersonalizationSummary(child, []).preferredCategories;
    const withNotes = getPersonalizationSummary({
      ...child,
      notes: "Animal interests, visual patterns, counting, motor coordination and calm routines",
    }, []).preferredCategories;
    const withDiagnosis = getPersonalizationSummary({
      ...child,
      diagnosis: "Communication and social support; sensory and emotion regulation",
    }, []).preferredCategories;

    expect(withNotes).toEqual(baseline);
    expect(withDiagnosis).toEqual(baseline);
  });

  it("still uses explicit structured preferences and staff-confirmed ratings", () => {
    const child = {
      id: "child-1",
      name: "Test child",
      avatar: "kid",
      age: 6,
      notes: "No preference recorded",
      familyMembers: [],
      diagnosis: undefined,
      personalizationProfile: {
        preferredStyle: "visual",
        communicationLevel: "gestures",
        reinforcementType: "social-praise",
        promptLevel: "verbal",
        transitionDifficulty: "high",
        interests: [],
        strengths: [],
        supportNeeds: [],
        sensoryPreferences: [],
        triggerPatterns: [],
        regulationSupports: [],
        clinicalRatings: {
          communicationSupport: 4,
          regulationSupport: 3,
          transitionSupport: 4,
          promptDependence: 4,
          reinforcementResponse: 3,
        },
        clinicalRatingHistory: [{ recordedBy: "therapist-1", recordedAt: "2026-11-14T09:00:00.000Z" }],
      },
      therapyGoals: [],
      skillProfile: emptySkillProfile(),
      progressionSettings: {
        autoAdvance: true,
        approvalRequired: true,
        recommendedDifficulty: "easy",
        maxDifficulty: "hard",
      },
    } as unknown as Child;

    const preferred = getPersonalizationSummary(child, []).preferredCategories;
    expect(preferred).toEqual(expect.arrayContaining([
      "colors-shapes", "matching", "memory", "social", "language", "daily-living", "sequences",
    ]));
  });

  it("uses only accepted results for monthly-plan outcome recommendations", () => {
    const assignment = assignmentWithResults([
      {
        id: "pending-result",
        gameId: "game-1",
        completedAt: "2026-11-14T09:00:00.000Z",
        durationSeconds: 90,
        score: 20,
        interactions: 5,
        reviewStatus: "pending",
        promptsNeeded: 8,
        emotionalRegulation: 2,
        frustrationEvents: 5,
      },
      {
        id: "accepted-result",
        gameId: "game-1",
        completedAt: "2026-11-14T10:00:00.000Z",
        durationSeconds: 90,
        score: 90,
        interactions: 12,
        reviewStatus: "accepted",
        promptsNeeded: 1,
        emotionalRegulation: 8,
        frustrationEvents: 0,
      },
    ]);

    expect(getAcceptedGameResults(assignment).map((result) => result.id)).toEqual(["accepted-result"]);
    expect(analyzeMonthlyPlanWeekOutcome(assignment)?.metrics).toMatchObject({
      averageScore: 90,
      averagePrompts: 1,
      averageRegulation: 8,
      totalFrustration: 0,
      completionRate: 100,
    });
    expect(analyzeMonthlyPlanWeekOutcome(assignment)?.recommendation).toBe("advance");
  });

  it("does not count pending games toward monthly-plan completion", () => {
    const assignment = assignmentWithResults([
      {
        id: "accepted-result",
        gameId: "game-1",
        completedAt: "2026-11-14T10:00:00.000Z",
        durationSeconds: 90,
        score: 90,
        interactions: 12,
        reviewStatus: "accepted",
      },
      {
        id: "pending-result",
        gameId: "game-2",
        completedAt: "2026-11-14T11:00:00.000Z",
        durationSeconds: 90,
        score: 95,
        interactions: 14,
        reviewStatus: "pending",
      },
    ], ["game-1", "game-2"]);

    expect(analyzeMonthlyPlanWeekOutcome(assignment)?.metrics.completionRate).toBe(50);
    expect(analyzeMonthlyPlanWeekOutcome(assignment)?.recommendation).toBe("hold");
  });

  it("does not generate an outcome recommendation from pending or legacy-unreviewed results", () => {
    const assignment = assignmentWithResults([
      {
        id: "pending-result",
        gameId: "game-1",
        completedAt: "2026-11-14T09:00:00.000Z",
        durationSeconds: 90,
        score: 100,
        interactions: 20,
        reviewStatus: "pending",
      },
      {
        id: "legacy-result",
        gameId: "game-1",
        completedAt: "2026-11-13T09:00:00.000Z",
        durationSeconds: 90,
        score: 100,
        interactions: 20,
        reviewStatus: "legacy_unreviewed",
      },
    ]);

    expect(analyzeMonthlyPlanWeekOutcome(assignment)).toBeNull();
  });

  it("keeps AAC participation in completion without using it as scored performance", () => {
    const requestGame = allGames.find((game) => game.engine === "choice-request");
    const participationOnlyEngines = new Set(["choice-request", "social", "sandbox", "slide", "bench"]);
    const scoredGame = allGames.find((game) => !participationOnlyEngines.has(game.engine));
    if (!requestGame || !scoredGame) throw new Error("Expected built-in AAC and scored games");

    const assignment = assignmentWithResults([
      {
        id: "aac-result",
        gameId: requestGame.id,
        completedAt: "2026-11-14T09:00:00.000Z",
        durationSeconds: 90,
        score: 0,
        interactions: 5,
        reviewStatus: "accepted",
      },
      {
        id: "scored-result",
        gameId: scoredGame.id,
        completedAt: "2026-11-14T10:00:00.000Z",
        durationSeconds: 90,
        score: 90,
        interactions: 12,
        reviewStatus: "accepted",
        promptsNeeded: 1,
        emotionalRegulation: 8,
        frustrationEvents: 0,
      },
    ], [requestGame.id, scoredGame.id]);

    const review = analyzeMonthlyPlanWeekOutcome(assignment);
    expect(review?.metrics).toMatchObject({
      averageScore: 90,
      totalFrustration: 0,
      completionRate: 100,
    });
    expect(review?.recommendation).toBe("advance");
  });

  it("does not infer scored progress or zero frustration from AAC-only participation", () => {
    const requestGame = allGames.find((game) => game.engine === "choice-request");
    if (!requestGame) throw new Error("Expected a built-in AAC game");

    const assignment = assignmentWithResults([
      {
        id: "aac-result",
        gameId: requestGame.id,
        completedAt: "2026-11-14T09:00:00.000Z",
        durationSeconds: 90,
        score: 0,
        interactions: 5,
        reviewStatus: "accepted",
      },
    ], [requestGame.id]);

    const review = analyzeMonthlyPlanWeekOutcome(assignment);
    expect(review?.metrics).toMatchObject({
      averageScore: null,
      totalFrustration: null,
      completionRate: 100,
    });
    expect(review?.recommendation).toBe("hold");
    expect(review?.reasons).toContain("No scored results; review participation separately.");
  });

  it("does not let AAC-only participation lower difficulty recommendations", () => {
    const requestGame = allGames.find((game) => game.engine === "choice-request");
    if (!requestGame) throw new Error("Expected a built-in AAC game");

    const child = {
      id: "child-1",
      name: "Child",
      avatar: "🌱",
      notes: "",
      diagnosis: "",
      skillProfile: {},
      therapyGoals: [],
      progressionSettings: { recommendedDifficulty: "hard" },
      personalizationProfile: {
        preferredStyle: "visual",
        communicationLevel: "phrases",
        reinforcementType: "social",
        promptLevel: "light",
        transitionDifficulty: "low",
        interests: [],
        strengths: [],
        supportNeeds: [],
        sensoryPreferences: [],
        triggerPatterns: [],
        regulationSupports: [],
        clinicalRatings: {
          communicationSupport: 1,
          regulationSupport: 1,
          transitionSupport: 1,
          promptDependence: 1,
          reinforcementResponse: 1,
        },
        clinicalRatingHistory: [{
          recordedBy: "therapist-1",
          recordedAt: "2026-11-14T09:00:00.000Z",
          communicationSupport: 1,
          regulationSupport: 1,
          transitionSupport: 1,
          promptDependence: 1,
          reinforcementResponse: 1,
        }],
      },
    } as unknown as Child;
    const assignment = assignmentWithResults([
      {
        id: "aac-result-1",
        gameId: requestGame.id,
        completedAt: "2026-11-13T09:00:00.000Z",
        durationSeconds: 90,
        score: 0,
        interactions: 5,
        reviewStatus: "accepted",
      },
      {
        id: "aac-result-2",
        gameId: requestGame.id,
        completedAt: "2026-11-14T09:00:00.000Z",
        durationSeconds: 90,
        score: 0,
        interactions: 5,
        reviewStatus: "accepted",
      },
    ], [requestGame.id]);

    expect(getPersonalizationSummary(child, [assignment]).recommendedDifficulty).toBe("hard");
  });

});
