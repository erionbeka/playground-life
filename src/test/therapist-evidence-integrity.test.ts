import { describe, expect, it } from "vitest";
import type { Child, ClinicalRatings } from "@/context/AppContext";
import { getChildReadinessState, getPersonalizationSummary } from "@/lib/personalization";

function makeChild(ratings: ClinicalRatings, assessed: boolean): Child {
  return {
    id: "child-evidence-test",
    name: "Test child",
    avatar: "🧒",
    age: 7,
    notes: "",
    diagnosis: undefined,
    familyMembers: [],
    personalizationProfile: {
      preferredStyle: "visual",
      communicationLevel: "emerging",
      reinforcementType: "social-praise",
      promptLevel: "verbal",
      transitionDifficulty: "high",
      interests: [],
      strengths: [],
      supportNeeds: [],
      sensoryPreferences: [],
      triggerPatterns: [],
      regulationSupports: [],
      clinicalRatings: ratings,
      clinicalRatingHistory: assessed
        ? [{ ...ratings, recordedAt: "2026-11-14T10:00:00.000Z", recordedBy: "therapist-1" }]
        : [],
    },
    therapyGoals: [],
    skillProfile: {
      social: 0,
      communication: 0,
      attention: 0,
      motor: 0,
      sequencing: 0,
      "emotional-regulation": 0,
      "daily-living": 0,
      academic: 0,
    },
    progressionSettings: {
      autoAdvance: false,
      approvalRequired: true,
      recommendedDifficulty: "hard",
      maxDifficulty: "hard",
    },
  };
}

const highSupportRatings: ClinicalRatings = {
  communicationSupport: 5,
  regulationSupport: 5,
  transitionSupport: 5,
  promptDependence: 5,
  reinforcementResponse: 5,
};

describe("clinical baseline evidence requirements", () => {
  it("does not treat default ratings as a staff-confirmed assessment", () => {
    const child = makeChild({
      communicationSupport: 1,
      regulationSupport: 1,
      transitionSupport: 1,
      promptDependence: 1,
      reinforcementResponse: 1,
    }, false);

    const readiness = getChildReadinessState(child, []);

    expect(readiness.supportNeed).toBe("unknown");
    expect(readiness.communicationReadiness).toBe("not-assessed");
    expect(readiness.transitionReadiness).toBe("not-assessed");
    expect(readiness.regulationRisk).toBe("unknown");
    expect(getPersonalizationSummary(child, []).recommendedDifficulty).toBe("easy");
  });

  it("uses ratings after a staff-confirmed assessment exists", () => {
    const child = makeChild(highSupportRatings, true);
    const readiness = getChildReadinessState(child, []);

    expect(readiness.supportNeed).toBe("high");
    expect(readiness.communicationReadiness).toBe("supported");
    expect(readiness.transitionReadiness).toBe("supported");
    expect(readiness.regulationRisk).toBe("high");
  });
});
