import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatAppDate, formatAppDateTime } from "@/lib/dateTime";

const captured = vi.hoisted(() => ({ text: [] as string[] }));

vi.mock("jspdf", () => ({
  default: class {
    internal = { pageSize: { getWidth: () => 210 } };
    setFontSize() {}
    setFont() {}
    setTextColor() {}
    setDrawColor() {}
    setFillColor() {}
    line() {}
    rect() {}
    roundedRect() {}
    addPage() {}
    splitTextToSize(value: string) { return [value]; }
    text(value: string | string[]) {
      captured.text.push(Array.isArray(value) ? value.join(" ") : value);
    }
    save() {}
  },
}));

vi.mock("@/lib/customCatalog", () => ({
  getCatalogGameById: (id: string) => ({ id, name: "Shape Match" }),
}));

import { generateReport } from "@/utils/reportGenerator";

function makeReport(language: "en" | "sq") {
  const result = {
    id: "result-1",
    assignmentId: "assignment-1",
    gameId: "game-1",
    completedAt: "2026-12-04T09:05:00.000Z",
    durationSeconds: 90,
    score: 80,
    interactions: 5,
    reviewStatus: "accepted",
    insights: [{ label: "Signal", detail: "Recorded detail", kind: "independence" }],
    trace: { trials: [], events: [] },
  };
  const assignment = {
    id: "assignment-1",
    childId: "child-1",
    type: "homework",
    gameIds: ["game-1"],
    completedGames: ["game-1"],
    dueDate: "2026-12-05",
    createdAt: "2026-12-01",
    status: "completed",
    results: [result],
    skillFocus: [],
    therapistApproval: "approved",
  };

  generateReport({
    childName: "Test Child",
    filterType: "all",
    language,
    assignments: [assignment] as never,
    children: [] as never,
    allResults: [result] as never,
    auditLog: [{
      id: "audit-1",
      actorRole: "therapist",
      actorId: "therapist-1",
      action: "result_accepted",
      entityType: "result",
      entityId: "result-1",
      details: "Accepted",
      createdAt: "2026-12-04T10:15:00.000Z",
    }] as never,
    metrics: {
      avgScore: 80,
      avgAttention: null,
      avgPrompts: null,
      avgEmotionReg: null,
      avgComm: null,
      totalFrustration: null,
      avgIndependence: null,
      totalPlayTime: 2,
    },
  });
}

describe("localized PDF report timestamps", () => {
  beforeEach(() => {
    captured.text.length = 0;
  });

  it("formats due, session, evidence, and audit timestamps in Albanian", () => {
    makeReport("sq");
    const output = captured.text.join("\n");

    expect(output).toContain(`Due: ${formatAppDate("2026-12-05", "sq")}`);
    expect(output).toContain(formatAppDateTime("2026-12-04T09:05:00.000Z", "sq"));
    expect(output).toContain(formatAppDateTime("2026-12-04T10:15:00.000Z", "sq"));
  });

  it("formats report timestamps in English when selected", () => {
    makeReport("en");
    const output = captured.text.join("\n");

    expect(output).toContain(`Due: ${formatAppDate("2026-12-05", "en")}`);
    expect(output).toContain(formatAppDateTime("2026-12-04T09:05:00.000Z", "en"));
  });
});
