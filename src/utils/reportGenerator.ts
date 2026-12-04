import { AuditEntry, Child, GameResult, HomeworkAssignment } from "@/context/AppContext";
import { getCatalogGameById } from "@/lib/customCatalog";
import { analyzeMonthlyPlanWeekOutcome, isScoredGameResult } from "@/lib/personalization";
import jsPDF from "jspdf";
import { formatAppDate, formatAppDateTime, type AppLanguage } from "@/lib/dateTime";

interface ReportData {
  childName: string;
  filterType: string;
  language?: AppLanguage;
  assignments: HomeworkAssignment[];
  children: Child[];
  allResults: GameResult[];
  auditLog?: AuditEntry[];
  metrics: {
    avgScore: number;
    avgAttention: number | null;
    avgPrompts: string | null;
    avgEmotionReg: number | null;
    avgComm: number | null;
    totalFrustration: number | null;
    avgIndependence: number | null;
    totalPlayTime: number;
  };
}

export function generateReport(data: ReportData) {
  const doc = new jsPDF();
  const language = data.language || "en";
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  const addText = (text: string, x: number, yPos: number, opts?: { fontSize?: number; fontStyle?: string; color?: [number, number, number]; maxWidth?: number }) => {
    doc.setFontSize(opts?.fontSize || 10);
    doc.setFont("helvetica", opts?.fontStyle || "normal");
    doc.setTextColor(...(opts?.color || [50, 50, 50]));
    const content = opts?.maxWidth ? doc.splitTextToSize(text, opts.maxWidth) : text;
    doc.text(content, x, yPos);
  };

  const addLine = (yPos: number) => {
    doc.setDrawColor(210, 210, 210);
    doc.line(15, yPos, pageWidth - 15, yPos);
  };

  const checkPage = () => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
  };

  addText("Playground Life", 15, y, { fontSize: 22, fontStyle: "bold", color: [80, 120, 200] });
  y += 8;
  addText("Activity & Therapist Review Summary", 15, y, { fontSize: 14, fontStyle: "bold" });
  y += 7;
  addText("Accepted results are app-submitted records reviewed by a therapist; acceptance does not independently verify every metric or establish clinical progress. Compare with direct observations and agreed goal criteria.", 15, y, { fontSize: 8, color: [100, 100, 100], maxWidth: 180 });
  y += 10;
  addText(`Generated: ${formatAppDate(new Date(), language)} | Child: ${data.childName} | Type: ${data.filterType}`, 15, y, { fontSize: 9, color: [120, 120, 120] });
  y += 5;
  addLine(y);
  y += 10;

  addText("EXECUTIVE SUMMARY", 15, y, { fontSize: 12, fontStyle: "bold", color: [80, 120, 200] });
  y += 8;
  [
    `Total assignments: ${data.assignments.length}`,
    `Therapist-accepted results: ${data.allResults.length}`,
    `Average activity score: ${data.allResults.some(isScoredGameResult) ? `${data.metrics.avgScore}/100` : "Not available — no scored results"}`,
    `Total play time: ${data.metrics.totalPlayTime} minutes`,
  ].forEach((item) => {
    addText(`- ${item}`, 20, y);
    y += 6;
  });
  y += 4;

  checkPage();
  addText("RECORDED SESSION METRICS — DESCRIPTIVE ONLY", 15, y, { fontSize: 11, fontStyle: "bold", color: [80, 120, 200] });
  y += 8;

  const metricRows: [string, string, string][] = [
    ["Metric", "Recorded value", "Context"],
    ["Activity score", data.allResults.some(isScoredGameResult) ? `${data.metrics.avgScore}/100` : "Not available", "Exploratory AAC request choices are excluded; activity scores are not developmental measures"],
  ];

  if (data.metrics.totalFrustration != null) {
    metricRows.push(["Recorded frustration events", `${data.metrics.totalFrustration} total`, "Event count only; review the session context"]);
  }

  if (data.metrics.avgAttention != null) metricRows.push(["Attention metric", `${data.metrics.avgAttention}/10`, "App-recorded value; depends on activity and instrumentation"]);
  if (data.metrics.avgPrompts != null) metricRows.push(["Prompts recorded", `${data.metrics.avgPrompts} average`, "Compare only when prompt definitions and activity are consistent"]);
  if (data.metrics.avgEmotionReg != null) metricRows.push(["Regulation metric", `${data.metrics.avgEmotionReg}/10`, "App-recorded value; not a validated clinical scale"]);
  if (data.metrics.avgComm != null) metricRows.push(["Communication attempts", `${data.metrics.avgComm} average/session`, "Count does not measure communication quality or intent"]);
  if (data.metrics.avgIndependence != null) metricRows.push(["Independence metric", `${data.metrics.avgIndependence}/10`, "Interpret alongside recorded prompts and therapist observation"]);

  const colWidths = [55, 35, 90];
  metricRows.forEach((row, rowIndex) => {
    checkPage();
    const bgColor: [number, number, number] = rowIndex === 0 ? [80, 120, 200] : rowIndex % 2 === 0 ? [245, 245, 250] : [255, 255, 255];
    doc.setFillColor(...bgColor);
    doc.rect(15, y - 4, pageWidth - 30, 7, "F");
    row.forEach((cell, cellIndex) => {
      const x = 17 + colWidths.slice(0, cellIndex).reduce((sum, width) => sum + width, 0);
      addText(cell, x, y, { fontSize: 8, fontStyle: rowIndex === 0 ? "bold" : "normal", color: rowIndex === 0 ? [255, 255, 255] : [50, 50, 50] });
    });
    y += 7;
  });
  y += 6;

  const acceptedResultSet = new Set(data.allResults);
  const evidenceSessions = data.assignments.flatMap((assignment) => {
    const child = data.children.find((entry) => entry.id === assignment.childId);
    return assignment.results.flatMap((result) => {
      if (!acceptedResultSet.has(result) || !result.insights?.length) return [];
      return [{ childName: child?.name || "Unknown", result }];
    });
  });
  if (evidenceSessions.length > 0) {
    checkPage();
    addText("RECORDED SIGNALS & SESSION EVIDENCE", 15, y, { fontSize: 11, fontStyle: "bold", color: [80, 120, 200] });
    y += 7;
    addText("Each signal points to its accepted source session. Signals are exploratory app outputs, not clinical conclusions.", 15, y, { fontSize: 8, color: [100, 100, 100], maxWidth: 180 });
    y += 8;
    evidenceSessions.forEach(({ childName, result }, index) => {
      const evidenceRef = "E-" + (index + 1);
      const gameName = getCatalogGameById(result.gameId)?.name || result.gameId;
      checkPage();
      doc.setFillColor(239, 246, 255);
      doc.roundedRect(15, y - 4, pageWidth - 30, 8, 2, 2, "F");
      addText(evidenceRef + " · " + childName + " · " + gameName + " · " + formatAppDateTime(result.completedAt, language), 18, y + 1, { fontSize: 8, fontStyle: "bold", color: [30, 64, 120] });
      y += 8;
      result.insights?.forEach((insight) => {
        const line = insight.label + ": " + insight.detail + " [" + evidenceRef + "]";
        const wrapped = doc.splitTextToSize(line, pageWidth - 38);
        checkPage();
        addText(line, 20, y, { fontSize: 7, color: [60, 60, 60], maxWidth: pageWidth - 38 });
        y += Math.max(4, wrapped.length * 3.5);
      });
      const evidenceDetail = result.trace
        ? result.trace.trials.length + " trials · " + result.trace.events.length + " events · replay data available"
        : "Summary only · replay data not captured";
      checkPage();
      addText("Source " + evidenceRef + ": " + evidenceDetail, 20, y, { fontSize: 7, color: [110, 110, 110] });
      y += 6;
    });
    y += 3;
  }

  checkPage();
  addText("ASSIGNMENT DETAILS", 15, y, { fontSize: 12, fontStyle: "bold", color: [80, 120, 200] });
  y += 8;

  data.assignments.forEach((assignment) => {
    checkPage();
    const child = data.children.find((entry) => entry.id === assignment.childId);
    const progress = assignment.gameIds.length > 0 ? Math.round((assignment.completedGames.length / assignment.gameIds.length) * 100) : 0;

    addText(`${child?.name || "Unknown"} - ${assignment.type} (${assignment.status})`, 17, y, { fontSize: 9, fontStyle: "bold" });
    y += 5;
    addText(`Due: ${formatAppDate(assignment.dueDate, language)} | Progress: ${progress}% | Mode: ${assignment.mode} | Difficulty: ${assignment.difficulty}`, 20, y, { fontSize: 8, color: [100, 100, 100] });
    y += 5;
    addText(`Approval: ${assignment.therapistApproval} | Skill focus: ${assignment.skillFocus.join(", ")}`, 20, y, { fontSize: 8, color: [100, 100, 100] });
    y += 5;
    if (assignment.monthlyPlan) {
      const monthlyReview = analyzeMonthlyPlanWeekOutcome(assignment);
      addText(
        `Monthly plan week ${assignment.monthlyPlan.weekNumber}: ${assignment.monthlyPlan.objective} | ${assignment.monthlyPlan.supportLevel} support | ${assignment.monthlyPlan.progressionDecision}`,
        20,
        y,
        { fontSize: 8, color: [100, 100, 100] }
      );
      y += 5;
      if (monthlyReview) {
        addText(`Outcome recommendation: ${monthlyReview.recommendation} | ${monthlyReview.summary}`, 20, y, { fontSize: 8, color: [100, 100, 100] });
        y += 5;
      }
    }

    const gameNames = assignment.gameIds.map((gameId) => {
      const game = getCatalogGameById(gameId);
      const done = assignment.completedGames.includes(gameId);
      return `${done ? "[x]" : "[ ]"} ${game?.name || gameId}`;
    });
    addText(`Games: ${gameNames.join(", ")}`, 20, y, { fontSize: 8 });
    y += 5;

    if (assignment.notes) {
      addText(`Notes: ${assignment.notes}`, 20, y, { fontSize: 8, fontStyle: "italic", color: [100, 100, 100] });
      y += 5;
    }

    assignment.results.forEach((result) => {
      checkPage();
      const game = getCatalogGameById(result.gameId);
      const accepted = result.reviewStatus === "accepted";
      const reviewLabel = accepted
        ? "accepted"
        : (result.reviewStatus || "legacy_unreviewed").replace(/_/g, " ");
      const detailLine = [
        !isScoredGameResult(result)
          ? `${game?.name || result.gameId}: Exploratory participation — not scored (${reviewLabel})`
          : `${game?.name || result.gameId}: Score ${result.score} (${reviewLabel})`,
        formatAppDateTime(result.completedAt, language),
        `${result.interactions} interactions`,
        `${Math.round(result.durationSeconds / 60)}m`,
        accepted && result.attentionSpan != null ? `Attention ${result.attentionSpan}/10` : null,
        accepted && result.emotionalRegulation != null ? `Emotion ${result.emotionalRegulation}/10` : null,
        accepted && result.promptsNeeded != null ? `${result.promptsNeeded} prompts` : null,
      ].filter(Boolean).join(", ");
      addText(detailLine, 22, y, { fontSize: 7 });
      y += 4;
    });

    y += 3;
    addLine(y);
    y += 5;
  });

  if (data.auditLog && data.auditLog.length > 0) {
    checkPage();
    addText("AUDIT SNAPSHOT", 15, y, { fontSize: 12, fontStyle: "bold", color: [80, 120, 200] });
    y += 8;
    data.auditLog.slice(0, 6).forEach((entry) => {
      checkPage();
      addText(`- ${entry.action.replace(/_/g, " ")} | ${formatAppDateTime(entry.createdAt, language)} | ${entry.details}`, 20, y, { fontSize: 8 });
      y += 6;
    });
    y += 4;
  }

  checkPage();
  addText("THERAPIST REVIEW CONSIDERATIONS", 15, y, { fontSize: 12, fontStyle: "bold", color: [80, 120, 200] });
  y += 8;

  const recommendations: string[] = [
    "Compare activity scores only across comparable activities, difficulty levels, support settings, and content versions.",
    "Review recorded prompts, trial traces, and session events alongside caregiver and therapist observations.",
    "Use an appropriate validated assessment and professional judgment for clinical conclusions; app metrics alone do not establish developmental change.",
  ];

  recommendations.forEach((entry) => {
    checkPage();
    addText(`- ${entry}`, 20, y, { fontSize: 9 });
    y += 7;
  });

  y += 8;
  checkPage();
  addLine(y);
  y += 5;
  addText("This report is auto-generated by Playground Life. Clinical decisions should be made in consultation with qualified professionals.", 15, y, { fontSize: 7, color: [150, 150, 150] });

  doc.save(`PlaygroundLife_Report_${data.childName.replace(/\s/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
