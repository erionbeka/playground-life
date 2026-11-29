import { describe, expect, it } from "vitest";
import { getNeedsAttentionAssignments, getPendingApprovalAssignments, getPendingResultReviewCount } from "@/lib/therapistQueues";

function assignment(
  id: string,
  overrides: Partial<{
    createdAt: string;
    therapistApproval: string;
    status: string;
    results: Array<{ reviewStatus?: string | null }>;
  }> = {}
) {
  return {
    id,
    createdAt: "2026-11-01T10:00:00.000Z",
    therapistApproval: "approved",
    status: "pending",
    results: [],
    ...overrides,
  };
}

describe("therapist review queues", () => {
  it("shows every pending approval, newest first, not only the first five assignments", () => {
    const assignments = [
      assignment("old-pending", { therapistApproval: "pending", createdAt: "2026-10-01T10:00:00.000Z" }),
      ...Array.from({ length: 7 }, (_, index) =>
        assignment(`approved-${index}`, { createdAt: `2026-11-${String(index + 1).padStart(2, "0")}T10:00:00.000Z` })
      ),
      assignment("new-pending", { therapistApproval: "pending", createdAt: "2026-11-15T10:00:00.000Z" }),
    ];

    expect(getPendingApprovalAssignments(assignments).map((entry) => entry.id))
      .toEqual(["new-pending", "old-pending"]);
  });

  it("prioritizes approvals, then result reviews, then in-progress work", () => {
    const assignments = [
      assignment("in-progress", { status: "in-progress" }),
      assignment("result-review", { results: [{ reviewStatus: "correction_requested" }] }),
      assignment("approval", { therapistApproval: "pending" }),
      assignment("completed"),
    ];

    expect(getNeedsAttentionAssignments(assignments).map((entry) => entry.id))
      .toEqual(["approval", "result-review", "in-progress"]);
  });

  it("does not classify rejected-only or completed work as needing attention", () => {
    const assignments = [
      assignment("rejected", { results: [{ reviewStatus: "rejected" }] }),
      assignment("completed"),
    ];

    expect(getNeedsAttentionAssignments(assignments)).toEqual([]);
  });
});


describe("pending result review count", () => {
  it("counts pending, legacy, and correction-requested results but excludes accepted and rejected results", () => {
    const assignments = [
      assignment("one", {
        results: [
          { reviewStatus: "pending" },
          { reviewStatus: "legacy_unreviewed" },
          { reviewStatus: "correction_requested" },
          { reviewStatus: "accepted" },
          { reviewStatus: "rejected" },
          {},
        ],
      }),
      assignment("two", { results: [{ reviewStatus: "pending" }] }),
    ];

    expect(getPendingResultReviewCount(assignments)).toBe(5);
  });
});
