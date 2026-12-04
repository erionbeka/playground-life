import type { Insight } from "@/lib/gameAnalytics";

export type InsightSignal<T> = T & { insight: Pick<Insight, "kind"> };

/** Filter the existing evidence list without changing its order or source records. */
export function filterEvidenceSignals<T extends { insight: Pick<Insight, "kind"> }>(
  signals: T[],
  kind: Insight["kind"] | "all",
): T[] {
  return kind === "all" ? signals : signals.filter((signal) => signal.insight.kind === kind);
}
