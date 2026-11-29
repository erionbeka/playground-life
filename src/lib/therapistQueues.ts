type QueueResult = {
  reviewStatus?: string | null;
};

type QueueAssignment = {
  createdAt: string;
  therapistApproval: string;
  status: string;
  results: readonly QueueResult[];
};

const reviewableResultStatuses = new Set([
  "pending",
  "legacy_unreviewed",
  "correction_requested",
]);

function newestFirst<T extends QueueAssignment>(a: T, b: T): number {
  const aTime = Date.parse(a.createdAt);
  const bTime = Date.parse(b.createdAt);
  return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
}

export function getPendingApprovalAssignments<T extends QueueAssignment>(
  assignments: readonly T[]
): T[] {
  return assignments
    .filter((assignment) => assignment.therapistApproval === "pending")
    .sort(newestFirst);
}

export function getNeedsAttentionAssignments<T extends QueueAssignment>(
  assignments: readonly T[]
): T[] {
  const needsResultReview = (assignment: QueueAssignment) =>
    assignment.results.some((result) =>
      reviewableResultStatuses.has(result.reviewStatus || "legacy_unreviewed")
    );

  const priority = (assignment: QueueAssignment) =>
    assignment.therapistApproval === "pending" ? 0
      : needsResultReview(assignment) ? 1 : 2;

  return assignments
    .filter((assignment) =>
      assignment.therapistApproval === "pending" ||
      assignment.status === "in-progress" ||
      needsResultReview(assignment)
    )
    .sort((a, b) => priority(a) - priority(b) || newestFirst(a, b));
}


export function getPendingResultReviewCount(assignments: readonly QueueAssignment[]): number {
  return assignments.reduce((count, assignment) => count + assignment.results.filter((result) =>
    reviewableResultStatuses.has(result.reviewStatus || "legacy_unreviewed")
  ).length, 0);
}
