import { useLanguage } from "@/context/LanguageContext";
import { useCallback, useMemo, useRef, useState } from "react";
import { ClinicalRatings, SkillDomain, useApp } from "@/context/AppContext";
import { getCatalogGameById, useCatalog } from "@/lib/customCatalog";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, Legend } from "recharts";
import { analyzeMonthlyPlanWeekOutcome, getAcceptedGameResults, isScoredGameResult } from "@/lib/personalization";
import ReviewBook from "./ReviewBook";
import { sumKnownValues } from "@/lib/knownMetrics";
import { getNeedsAttentionAssignments, getPendingApprovalAssignments } from "@/lib/therapistQueues";
import type { Insight } from "@/lib/gameAnalytics";
import { filterEvidenceSignals } from "@/lib/therapistEvidence";
import { formatAppDate, formatAppDateTime } from "@/lib/dateTime";

const domainLabels: Record<SkillDomain, string> = {
  social: "Social",
  communication: "Communication",
  attention: "Attention",
  motor: "Motor",
  sequencing: "Sequencing",
  "emotional-regulation": "Emotional Reg.",
  "daily-living": "Daily Living",
  academic: "Academic",
};

const clinicalRatingLabels: Array<{ key: keyof ClinicalRatings; label: string }> = [
  { key: "communicationSupport", label: "Communication" },
  { key: "regulationSupport", label: "Regulation" },
  { key: "transitionSupport", label: "Transitions" },
  { key: "promptDependence", label: "Prompting" },
  { key: "reinforcementResponse", label: "Reinforcement" },
];

export default function HomeworkReview() {
  const { lang } = useLanguage();
  const t = (en: string, sq: string) => lang === "sq" ? sq : en;
  const { assignments, children, removeGameFromAssignment, approveAssignment, reviewGameResult, updateGoalStatus } = useApp();
  const catalog = useCatalog();
  const [selectedChildId, setSelectedChildId] = useState<string>("all");
  const [sessionReview, setSessionReview] = useState<{ assignment: (typeof assignments)[number]; page: number } | null>(null);
  const [filterType, setFilterType] = useState<"all" | "homework" | "classwork">("all");
  const [reviewMode, setReviewMode] = useState<"quick" | "detailed">("quick");
  const [generating, setGenerating] = useState(false);
  const [reviewRationales, setReviewRationales] = useState<Record<string, string>>({});
  const [reviewingResultId, setReviewingResultId] = useState<string | null>(null);
  const reviewInFlightRef = useRef(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [insightFilter, setInsightFilter] = useState<Insight["kind"] | "all">("all");

  const getChild = useCallback((id: string) => children.find((entry) => entry.id === id), [children]);
  const selectedChildren = useMemo(
    () => selectedChildId === "all" ? children : children.filter((child) => child.id === selectedChildId),
    [children, selectedChildId]
  );

  const filteredAssignments = useMemo(
    () =>
      assignments.filter((assignment) => {
        if (selectedChildId !== "all" && assignment.childId !== selectedChildId) return false;
        if (filterType !== "all" && assignment.type !== filterType) return false;
        return true;
      }),
    [assignments, filterType, selectedChildId]
  );

  const allResults = useMemo(() => filteredAssignments.flatMap(getAcceptedGameResults), [filteredAssignments]);
  const needsAttentionAssignments = useMemo(() => getNeedsAttentionAssignments(filteredAssignments), [filteredAssignments]);
  const pendingApprovalAssignments = useMemo(() => getPendingApprovalAssignments(filteredAssignments), [filteredAssignments]);
  const pendingResults = useMemo(
    () => filteredAssignments.flatMap((assignment) =>
      assignment.results
        .filter((result) => ["pending", "legacy_unreviewed", "correction_requested"].includes(result.reviewStatus || "legacy_unreviewed"))
        .map((result) => ({ assignment, result }))
    ),
    [filteredAssignments]
  );
  // Keep session history available in Quick Review as well as Detailed Review.
  // Older results may have no replay trace; they still open their saved summary.
  const recentSessions = useMemo(
    () => filteredAssignments
      .flatMap((assignment) => assignment.results.map((result, page) => ({ assignment, result, page })))
      .sort((a, b) => {
        const aTime = Date.parse(a.result.completedAt);
        const bTime = Date.parse(b.result.completedAt);
        return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
      })
      .slice(0, 12),
    [filteredAssignments]
  );
  const scoredResults = allResults.filter(isScoredGameResult);
  const avgScore = scoredResults.length > 0 ? Math.round(scoredResults.reduce((sum, result) => sum + result.score, 0) / scoredResults.length) : 0;
  const avgAttention = allResults.filter((result) => result.attentionSpan != null).length > 0
    ? Math.round(allResults.filter((result) => result.attentionSpan != null).reduce((sum, result) => sum + (result.attentionSpan || 0), 0) / allResults.filter((result) => result.attentionSpan != null).length)
    : null;
  const avgPrompts = allResults.filter((result) => result.promptsNeeded != null).length > 0
    ? (allResults.filter((result) => result.promptsNeeded != null).reduce((sum, result) => sum + (result.promptsNeeded || 0), 0) / allResults.filter((result) => result.promptsNeeded != null).length).toFixed(1)
    : null;
  const avgEmotionReg = allResults.filter((result) => result.emotionalRegulation != null).length > 0
    ? Math.round(allResults.filter((result) => result.emotionalRegulation != null).reduce((sum, result) => sum + (result.emotionalRegulation || 0), 0) / allResults.filter((result) => result.emotionalRegulation != null).length)
    : null;
  const avgComm = allResults.filter((result) => result.communicationAttempts != null).length > 0
    ? Math.round(allResults.filter((result) => result.communicationAttempts != null).reduce((sum, result) => sum + (result.communicationAttempts || 0), 0) / allResults.filter((result) => result.communicationAttempts != null).length)
    : null;
  const totalFrustration = sumKnownValues(allResults.map((result) => result.frustrationEvents));
  const avgIndependence = allResults.filter((result) => result.independenceLevel != null).length > 0
    ? Math.round(allResults.filter((result) => result.independenceLevel != null).reduce((sum, result) => sum + (result.independenceLevel || 0), 0) / allResults.filter((result) => result.independenceLevel != null).length)
    : null;
  const avgTransitionEase = allResults.filter((result) => result.transitionEase != null).length > 0
    ? Math.round(allResults.filter((result) => result.transitionEase != null).reduce((sum, result) => sum + (result.transitionEase || 0), 0) / allResults.filter((result) => result.transitionEase != null).length)
    : null;
  const totalPlayTime = Math.round(allResults.reduce((sum, result) => sum + result.durationSeconds, 0) / 60);

  const chartData = useMemo(
    () =>
      selectedChildren.map((child) => {
        const childResults = filteredAssignments.filter((assignment) => assignment.childId === child.id).flatMap(getAcceptedGameResults);
        const childScoredResults = childResults.filter(isScoredGameResult);
        const childAvg = childScoredResults.length > 0 ? Math.round(childScoredResults.reduce((sum, result) => sum + result.score, 0) / childScoredResults.length) : 0;
        return { name: child.name, avgScore: childScoredResults.length > 0 ? childAvg : null, totalGames: childResults.length };
      }),
    [selectedChildren, filteredAssignments]
  );

  const skillDomainData = useMemo(
    () =>
      (Object.keys(domainLabels) as SkillDomain[]).map((domain) => {
        const average = selectedChildren.length > 0
          ? Math.round(selectedChildren.reduce((sum, child) => sum + (child.skillProfile[domain] || 0), 0) / selectedChildren.length)
          : 0;
        return { domain: domainLabels[domain], value: average };
      }),
    [selectedChildren]
  );

  const goalProgressData = useMemo(
    () =>
      selectedChildren
        .flatMap((child) => child.therapyGoals.map((goal) => ({
          childId: child.id,
          childName: child.name,
          id: goal.id,
          title: goal.title,
          domain: goal.domain,
          status: goal.status,
          target: goal.targetLevel,
          current: child.skillProfile[goal.domain] || 0,
        })))
        .slice(0, 8),
    [selectedChildren]
  );

  const selectedChild = selectedChildId === "all" ? null : getChild(selectedChildId);
  const clinicalScaleSummary = useMemo(
    () =>
      selectedChildren.map((child) => {
        const assessments = child.personalizationProfile.clinicalRatingHistory.filter((entry) => Boolean(entry.recordedBy));
        const baseline = assessments[0] || null;
        const current = child.personalizationProfile.clinicalRatings;
        return {
          child,
          baseline,
          assessmentCount: assessments.length,
          current,
          averageChange: baseline
            ? Math.round(
                (
                  Object.values(current).reduce((sum, value) => sum + value, 0) -
                  Object.keys(current).reduce((sum, key) => sum + baseline[key as keyof ClinicalRatings], 0)
                ) / Object.keys(current).length
              )
            : null,
        };
      }),
    [selectedChildren]
  );

  const clinicalTrendData = useMemo(() => {
    if (!selectedChild) return [];
    return selectedChild.personalizationProfile.clinicalRatingHistory.filter((entry) => Boolean(entry.recordedBy)).map((entry, index) => ({
      visit: `V${index + 1}`,
      recordedAt: entry.recordedAt,
      communication: entry.communicationSupport,
      regulation: entry.regulationSupport,
      transitions: entry.transitionSupport,
      prompting: entry.promptDependence,
      reinforcement: entry.reinforcementResponse,
    }));
  }, [selectedChild]);
  const monthlyPlanReviews = useMemo(
    () =>
      filteredAssignments
        .filter((assignment) => assignment.monthlyPlan)
        .map((assignment) => ({
          assignment,
          child: getChild(assignment.childId),
          review: analyzeMonthlyPlanWeekOutcome(assignment),
        })),
    [filteredAssignments, getChild]
  );

  // Only surface signals attached to therapist-accepted results, and retain the exact session page as evidence.
  const evidenceSignals = useMemo(
    () => filteredAssignments.flatMap((assignment) =>
      getAcceptedGameResults(assignment).flatMap((result) => {
        const page = assignment.results.findIndex((entry) =>
          result.id ? entry.id === result.id : entry === result
        );
        if (page < 0) return [];
        return (result.insights || []).map((insight, index) => ({
          id: result.id || assignment.id + ":" + result.gameId + ":" + page + ":" + index,
          assignment,
          result,
          page,
          insight,
        }));
      })
    ).slice(0, 24),
    [filteredAssignments]
  );

  const visibleEvidenceSignals = useMemo(
    () => filterEvidenceSignals(evidenceSignals, insightFilter),
    [evidenceSignals, insightFilter]
  );

  const handleResultReview = async (
    assignmentId: string,
    resultId: string,
    decision: "accepted" | "rejected" | "correction_requested"
  ) => {
    // Prevent multiple result-review transactions and refreshes from overlapping.
    if (reviewInFlightRef.current) return;
    reviewInFlightRef.current = true;
    setReviewingResultId(resultId);
    setReviewError(null);
    try {
      await reviewGameResult(assignmentId, resultId, decision, reviewRationales[resultId] || "");
      setReviewRationales((current) => {
        const next = { ...current };
        delete next[resultId];
        return next;
      });
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : "Could not save the result review.");
    } finally {
      reviewInFlightRef.current = false;
      setReviewingResultId(null);
    }
  };

  const handleGeneratePDF = async () => {
    setGenerating(true);
    try {
      const { generateReport } = await import("@/utils/reportGenerator");
      const childName = selectedChildId === "all" ? "All Children" : getChild(selectedChildId)?.name || "Child";
      generateReport({
        childName,
        filterType,
        language: lang,
        assignments: filteredAssignments,
        children,
        allResults,
        metrics: { avgScore, avgAttention, avgPrompts, avgEmotionReg, avgComm, totalFrustration, avgIndependence, totalPlayTime },
      });
    } catch (error) {
      console.error("PDF generation failed:", error);
    }
    setGenerating(false);
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">{t("Therapist Activity & Review", "Aktivitetet dhe shqyrtimi nga terapisti")}</h2>
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">{t("App-submitted metrics; compare with direct observation and agreed goal criteria.", "Matjet nga aplikacioni; krahasoji me vëzhgimin e drejtpërdrejtë dhe kriteret e dakorduara të qëllimit.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-lg bg-muted p-1">
            <button onClick={() => setReviewMode("quick")} className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors ${reviewMode === "quick" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              Quick Review
            </button>
            <button onClick={() => setReviewMode("detailed")} className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors ${reviewMode === "detailed" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              Detailed Review
            </button>
          </div>
          <select value={selectedChildId} onChange={(event) => setSelectedChildId(event.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground">
            <option value="all">{t("All Children", "Të gjithë fëmijët")}</option>
            {children.map((child) => <option key={child.id} value={child.id}>{child.avatar} {child.name}</option>)}
          </select>
          <select value={filterType} onChange={(event) => setFilterType(event.target.value as typeof filterType)} className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground">
            <option value="all">{t("All Types", "Të gjitha llojet")}</option>
            <option value="homework">{t("Homework", "Detyrë shtëpie")}</option>
            <option value="classwork">{t("Classwork", "Detyrë klase")}</option>
          </select>
          <button onClick={handleGeneratePDF} disabled={generating} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground touch-target disabled:opacity-50">
            {generating ? "Generating..." : "Export PDF"}
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl bg-muted p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{scoredResults.length > 0 ? avgScore : "—"}</p>
          <p className="text-xs text-muted-foreground">{t("Avg scored activity result", "Rezultati mesatar i aktiviteteve")}</p>
        </div>
        <div className="rounded-xl bg-muted p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{totalPlayTime}m</p>
          <p className="text-xs text-muted-foreground">{t("Play Time", "Koha e lojës")}</p>
        </div>
        <div className="rounded-xl bg-muted p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{allResults.length}</p>
          <p className="text-xs text-muted-foreground">{t("Games Completed", "Lojërat e përfunduara")}</p>
        </div>
        <div className="rounded-xl bg-muted p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{goalProgressData.filter((goal) => goal.status === "achieved").length}/{goalProgressData.length}</p>
          <p className="text-xs text-muted-foreground">{t("Goals marked achieved", "Qëllimet e shënuara si të arritura")}</p>
        </div>
      </div>

      {reviewMode === "quick" && recentSessions.length > 0 ? (
        <section className="mb-6 rounded-xl bg-muted p-4" aria-labelledby="recent-sessions-heading">
          <h3 id="recent-sessions-heading" className="mb-3 font-display font-semibold text-foreground">
            {t("Recent Sessions", "Seancat e fundit")}
          </h3>
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {recentSessions.map(({ assignment, result, page }) => {
              const childName = getChild(assignment.childId)?.name || t("Child", "Fëmija");
              const gameName = getCatalogGameById(result.gameId)?.name || result.gameId;
              return (
                <div
                  key={`${assignment.id}:${result.id || `${result.gameId}-${page}`}`}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{childName} · {gameName}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatAppDateTime(result.completedAt, lang)} · {result.trace
                        ? t("Replay available", "Riluajtja është në dispozicion")
                        : t("Session summary", "Përmbledhja e seancës")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSessionReview({ assignment, page })}
                    className="touch-target shrink-0 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10"
                  >
                    {t("View session", "Shiko seancën")} →
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {reviewMode === "quick" ? (
        <>
          <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="rounded-xl bg-muted p-4">
              <h3 className="mb-3 font-display font-semibold text-foreground">{t("Needs Attention", "Kërkon vëmendje")}</h3>
              <div className="space-y-3">
                {needsAttentionAssignments.length === 0 ? (
                  <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
                    {t("Nothing needs attention right now.", "Asgjë nuk kërkon vëmendje për momentin.")}
                  </p>
                ) : null}
                {needsAttentionAssignments.slice(0, 5).map((assignment) => {
                  const child = getChild(assignment.childId);
                  const review = assignment.monthlyPlan ? analyzeMonthlyPlanWeekOutcome(assignment) : null;
                  return (
                    <div key={`quick-${assignment.id}`} className="rounded-xl border border-border bg-card p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-foreground">{child?.name} · {assignment.type}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {assignment.therapistApproval} · {assignment.difficulty} · {t("Due", "Afati")} {formatAppDate(assignment.dueDate, lang)}
                          </p>
                          {review ? <p className="mt-1 text-xs text-foreground">{review.summary}</p> : null}
                        </div>
                        <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-foreground">
                          {assignment.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-muted p-4">
              <h3 className="mb-3 font-display font-semibold text-foreground">{t("Quick Snapshot", "Përmbledhje e shpejtë")}</h3>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>{filteredAssignments.filter((assignment) => assignment.therapistApproval === "pending").length} assignments still need therapist review.</p>
                <p>{goalProgressData.filter((goal) => goal.status === "achieved").length} of {goalProgressData.length} visible goals are achieved.</p>
                <p>{skillDomainData.slice(0, 3).map((entry) => `${entry.domain} ${entry.value}%`).join(" · ")}</p>
                <p>{monthlyPlanReviews.filter(({ review }) => review?.recommendation === "step-back").length} monthly-plan weeks are signaling a step back.</p>
              </div>
            </div>
          </div>

          <div className="mb-6 rounded-xl bg-muted p-4">
            <h3 className="mb-3 font-display font-semibold text-foreground">{t("Quick Assignment Review", "Shqyrtim i shpejtë i caktimit")}</h3>
            <div className="space-y-3">
              {filteredAssignments.slice(0, 8).map((assignment) => {
                const child = getChild(assignment.childId);
                const progress = assignment.gameIds.length > 0 ? Math.round((assignment.completedGames.length / assignment.gameIds.length) * 100) : 0;

                return (
                  <div key={`quick-list-${assignment.id}`} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{child?.name} · {assignment.type}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {assignment.skillFocus.map((domain) => domain.replace("-", " ")).join(", ")} · {assignment.difficulty}
                        </p>
                      </div>
                      <span className="rounded-full bg-accent/20 px-2 py-1 text-xs font-semibold text-foreground">{progress}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      ) : null}

      {reviewMode === "detailed" ? (
      <>
      <section className="mb-6 rounded-xl bg-muted p-4" aria-labelledby="evidence-signals-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 id="evidence-signals-heading" className="font-display font-semibold text-foreground">{t("Session signals", "Sinjalet e seancave")}</h3>
          <span className="text-xs text-muted-foreground">{t("Exploratory · accepted results only", "Eksploruese · vetëm rezultatet e pranuara")}</span>
        </div>
        {evidenceSignals.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No recorded signals are available for the selected sessions.", "Nuk ka sinjale të regjistruara për seancat e zgjedhura.")}</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t("Filter session signals by category", "Filtro sinjalet e seancave sipas kategorisë")}>
              {([
                ["all", t("All", "Të gjitha")],
                ["independence", t("Independence", "Pavarësia")],
                ["fading", t("Prompting", "Ndihma")],
                ["latency", t("Response time", "Koha e përgjigjes")],
                ["side-bias", t("Side bias", "Anësia")],
                ["perseveration", t("Repeated responses", "Përgjigjet e përsëritura")],
                ["engagement", t("Engagement", "Angazhimi")],
                ["trend", t("Trend", "Trendi")],
              ] as const).map(([kind, label]) => {
                const count = kind === "all" ? evidenceSignals.length : evidenceSignals.filter((entry) => entry.insight.kind === kind).length;
                if (kind !== "all" && count === 0) return null;
                return (
                  <button key={kind} type="button" onClick={() => setInsightFilter(kind)} aria-pressed={insightFilter === kind}
                    className={`rounded-full px-3 py-2 text-xs font-semibold transition-colors ${insightFilter === kind ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}>
                    {label} ({count})
                  </button>
                );
              })}
            </div>
            {visibleEvidenceSignals.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("No signals match this category.", "Nuk ka sinjale në këtë kategori.")}</p>
            ) : (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {visibleEvidenceSignals.map(({ id, assignment, result, page, insight }) => {
              const game = getCatalogGameById(result.gameId);
              return (
                <article key={id} className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{insight.label}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{getChild(assignment.childId)?.name || t("Child", "Fëmija")} · {game?.name || result.gameId} · {formatAppDateTime(result.completedAt, lang)}</p>
                    </div>
                    <span className={"shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold " + (insight.tone === "watch" ? "bg-amber-100 text-amber-900" : insight.tone === "good" ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700")}>
                      {insight.tone === "watch" ? t("Review", "Shqyrto") : insight.tone === "good" ? t("Positive signal", "Sinjal pozitiv") : t("Info", "Info")}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-foreground">{insight.detail}</p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <span className="text-[11px] text-muted-foreground">
                      {result.trace
                        ? result.trace.trials.length + " " + t("trials", "prova") + " · " + result.trace.events.length + " " + t("events", "ngjarje")
                        : t("Summary only · no replay trace", "Vetëm përmbledhje · pa gjurmë riluajtjeje")}
                    </span>
                    <button type="button" onClick={() => setSessionReview({ assignment, page })} className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10">
                      {result.trace ? t("Open evidence", "Hap dëshminë") : t("Open summary", "Hap përmbledhjen")} →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
            )}
          </>
        )}
      </section>
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-xl bg-muted p-4">
          <h3 className="mb-3 font-display font-semibold text-foreground">{t("Approval Workflow", "Procesi i miratimit")}</h3>
          <div className="space-y-3">
            {pendingApprovalAssignments.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
                {t("No assignments are waiting for approval.", "Nuk ka caktime që presin miratim.")}
              </p>
            ) : null}
            {pendingApprovalAssignments.slice(0, 5).map((assignment) => (
              <div key={assignment.id} className="rounded-xl border border-border bg-card p-3">
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{getChild(assignment.childId)?.name} · {assignment.type}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {assignment.therapistApproval} · {assignment.difficulty} · {assignment.skillFocus.map((domain) => domain.replace("-", " ")).join(", ")}
                    </p>
                  </div>
                  {assignment.therapistApproval === "pending" ? (
                    <div className="flex gap-2">
                      <button onClick={() => approveAssignment(assignment.id, "approved")} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">{t("Approve", "Mirato")}</button>
                      <button onClick={() => approveAssignment(assignment.id, "adjusted", assignment.difficulty === "hard" ? "medium" : "hard")} className="rounded-lg bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">{t("Adjust", "Përshtat")}</button>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-primary">{assignment.approvedBy || "therapist"}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-muted p-4">
          <h3 className="mb-3 font-display font-semibold text-foreground">{t("Therapist Review Snapshot", "Përmbledhje e shqyrtimit nga terapisti")}</h3>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>{filteredAssignments.filter((assignment) => assignment.therapistApproval === "pending").length} assignments still need therapist review before progression.</p>
            <p>{goalProgressData.filter((goal) => goal.status === "achieved").length} of {goalProgressData.length} visible goals are currently achieved.</p>
            <p>{skillDomainData.slice(0, 3).map((entry) => `${entry.domain} ${entry.value}%`).join(" · ")}</p>
          </div>
        </div>
      </div>

      <div className="mb-2">
        <h3 className="mb-1 font-display font-semibold text-foreground">{t("Recorded app metrics", "Matjet e regjistruara në aplikacion")}</h3>
        <p className="mb-3 text-xs text-muted-foreground">{t("Each measure keeps its own unit. Sample size is shown; compare only the same activity and recording method.", "Çdo matje ruan njësinë e vet. Tregohet numri i seancave; krahaso vetëm të njëjtin aktivitet dhe metodë regjistrimi.")}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          {avgAttention != null ? <MetricCard label={t("Attention · /10", "Vëmendje · /10")} value={`${avgAttention}/10`} note={`n=${allResults.filter((result) => result.attentionSpan != null).length}`} /> : null}
          {avgPrompts != null ? <MetricCard label={t("Prompts · avg", "Ndihma · mes.")} value={avgPrompts} note={`n=${allResults.filter((result) => result.promptsNeeded != null).length}`} /> : null}
          {avgEmotionReg != null ? <MetricCard label={t("Regulation · /10", "Rregullimi · /10")} value={`${avgEmotionReg}/10`} note={`n=${allResults.filter((result) => result.emotionalRegulation != null).length}`} /> : null}
          {avgComm != null ? <MetricCard label={t("Communication attempts", "Përpjekje komunikimi")} value={`${avgComm}`} note={`n=${allResults.filter((result) => result.communicationAttempts != null).length}`} /> : null}
          <MetricCard label={t("Frustration events", "Ngjarje frustrimi")} value={totalFrustration == null ? "—" : String(totalFrustration)} note={`n=${allResults.filter((result) => result.frustrationEvents != null).length}`} />
          {avgIndependence != null ? <MetricCard label={t("Independence · /10", "Pavarësia · /10")} value={`${avgIndependence}/10`} note={`n=${allResults.filter((result) => result.independenceLevel != null).length}`} /> : null}
          {avgTransitionEase != null ? <MetricCard label={t("Transition · /10", "Tranzicioni · /10")} value={`${avgTransitionEase}/10`} note={`n=${allResults.filter((result) => result.transitionEase != null).length}`} /> : null}
        </div>
      </div>

      <div className="mb-6 rounded-xl bg-muted p-4">
        <h3 className="mb-3 font-display font-semibold text-foreground">{t("Scores by Child", "Rezultatet sipas fëmijës")}</h3>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="name" fontSize={12} />
            <YAxis domain={[0, 100]} fontSize={12} />
            <Tooltip />
            <Bar dataKey="avgScore" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} name="Avg Score" />
            <Bar dataKey="totalGames" fill="hsl(var(--secondary))" radius={[6, 6, 0, 0]} name="Games Played" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-muted p-4">
          <h3 className="mb-1 font-display font-semibold text-foreground">{t("Configured skill profile", "Profili i konfiguruar i aftësive")}</h3>
          <p className="mb-3 text-xs text-muted-foreground">{t("Configured values · not demonstrated mastery.", "Vlera të konfiguruara · jo zotërim i dëshmuar.")}</p>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={skillDomainData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" domain={[0, 100]} fontSize={12} />
              <YAxis type="category" dataKey="domain" width={110} fontSize={11} />
              <Tooltip />
              <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl bg-muted p-4">
          <h3 className="mb-3 font-display font-semibold text-foreground">{t("Therapy Goal Tracking", "Përcjellja e qëllimeve terapeutike")}</h3>
          <div className="space-y-3">
            {goalProgressData.map((goal) => (
              <div key={goal.id} className="rounded-xl border border-border bg-card p-3">
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-foreground">{goal.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{goal.childName} · {domainLabels[goal.domain]} · target {goal.target}% · saved profile value {goal.current}%</p>
                  </div>
                  <div className="flex gap-2">
                    {goal.status !== "achieved" ? (
                      <button onClick={() => updateGoalStatus(goal.childId, goal.id, "achieved")} className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground">
                        Mark Achieved
                      </button>
                    ) : null}
                    {goal.status === "achieved" ? (
                      <button onClick={() => updateGoalStatus(goal.childId, goal.id, "active")} className="rounded-lg bg-muted px-3 py-1.5 text-xs font-semibold text-foreground">
                        Reopen
                      </button>
                    ) : null}
                  </div>
                </div>
                <div className="mt-3 h-2 w-full rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(goal.current, 100)}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Current score {goal.current}% · status {goal.status}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-6 rounded-xl bg-muted p-4">
        <h3 className="mb-3 font-display font-semibold text-foreground">{t("Clinical Profile Summary", "Përmbledhja e profilit klinik")}</h3>
        <p className="mb-3 text-xs text-muted-foreground">Clinical scales use a 1 to 5 support-need scale. Lower scores indicate more independence and easier regulation.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {clinicalScaleSummary.map(({ child, baseline, assessmentCount, current, averageChange }) => (
            <div key={child.id} className="rounded-xl border border-border bg-card p-4">
              <p className="font-semibold text-foreground">{child.avatar} {child.name}</p>
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                <p>Communication: {child.personalizationProfile.communicationLevel}</p>
                <p>Reinforcement: {child.personalizationProfile.reinforcementType.replace(/-/g, " ")}</p>
                <p>Prompt level: {child.personalizationProfile.promptLevel.replace(/-/g, " ")}</p>
                <p>Transition difficulty: {child.personalizationProfile.transitionDifficulty}</p>
              </div>
              <div className="mt-3 rounded-lg bg-muted p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("Tracked clinical scales", "Shkallët klinike të përcjella")}</p>
                {baseline ? (
                  <div className="mt-2 space-y-1 text-xs text-foreground">
                    {clinicalRatingLabels.map(({ key, label }) => {
                      const delta = current[key] - baseline[key];
                      const signedDelta = delta > 0 ? `+${delta}` : `${delta}`;
                      return (
                        <p key={`${child.id}-${key}`}>
                          {label}: {baseline[key]}/5 to {current[key]}/5 (change {signedDelta})
                        </p>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">{t("No staff-confirmed dated baseline recorded. Change is not calculated.", "Nuk është regjistruar një vlerë fillestare me datë e konfirmuar nga stafi. Ndryshimi nuk llogaritet.")}</p>
                )}
                <p className="mt-2 text-[10px] text-muted-foreground">
                  {assessmentCount} verified assessment{assessmentCount === 1 ? "" : "s"} recorded.
                  {averageChange === null
                    ? " Average change unavailable without a baseline."
                    : ` Average numerical change: ${averageChange > 0 ? "+" : ""}${averageChange}/5.`}
                </p>
              </div>
              <ProfileLine label="Triggers" values={child.personalizationProfile.triggerPatterns} />
              <ProfileLine label="Regulation" values={child.personalizationProfile.regulationSupports} />
            </div>
          ))}
        </div>
      </div>

      {selectedChild ? (
        <div className="mb-6 rounded-xl bg-muted p-4">
          <h3 className="mb-3 font-display font-semibold text-foreground">{t("Clinical Scales Over Time", "Shkallët klinike me kalimin e kohës")}</h3>
          <p className="mb-3 text-xs text-muted-foreground">{selectedChild.name}'s staff-confirmed assessments across communication, regulation, transitions, prompting, and reinforcement support.</p>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={clinicalTrendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="visit" fontSize={12} />
              <YAxis domain={[1, 5]} allowDecimals={false} fontSize={12} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="communication" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="regulation" stroke="#0f766e" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="transitions" stroke="#d97706" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="prompting" stroke="#7c3aed" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="reinforcement" stroke="#dc2626" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : null}

      {monthlyPlanReviews.length > 0 ? (
        <div className="mb-6 rounded-xl bg-muted p-4">
          <h3 className="mb-3 font-display font-semibold text-foreground">{t("Monthly Plan Outcome Review", "Shqyrtimi i rezultateve të planit mujor")}</h3>
          <div className="space-y-3">
            {monthlyPlanReviews.map(({ assignment, child, review }) => (
              <div key={`review-${assignment.id}`} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {child?.name} - Week {assignment.monthlyPlan?.weekNumber}: {assignment.monthlyPlan?.objective}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Planned {assignment.monthlyPlan?.progressionDecision} with {assignment.monthlyPlan?.supportLevel} support.
                    </p>
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                    review?.recommendation === "advance"
                      ? "bg-secondary/20 text-foreground"
                      : review?.recommendation === "step-back"
                        ? "bg-destructive/10 text-destructive"
                        : review?.recommendation === "review"
                          ? "bg-primary/10 text-foreground"
                          : "bg-amber-100 text-amber-800"
                  }`}>
                    {review ? `${t("Suggested", "Sugjerim")}: ${review.recommendation}` : "Waiting for outcomes"}
                  </span>
                </div>

                {review ? (
                  <>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground md:grid-cols-5">
                      <p>Completion: {review.metrics.completionRate}%</p>
                      <p>Score: {review.metrics.averageScore == null ? "—" : `${review.metrics.averageScore}%`}</p>
                      <p>Prompts: {review.metrics.averagePrompts ?? "-"}</p>
                      <p>Regulation: {review.metrics.averageRegulation ?? "-"}/10</p>
                      <p>Frustration: {review.metrics.totalFrustration ?? "—"}</p>
                    </div>
                    <p className="mt-3 text-sm text-foreground">{review.summary}</p>
                    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {review.reasons.map((reason) => (
                        <p key={`${assignment.id}-${reason}`}>- {reason}</p>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">{t("Complete at least one game in this week to unlock an outcome-based recommendation.", "Përfundo së paku një lojë këtë javë për të marrë një rekomandim të bazuar në rezultate.")}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mb-6 rounded-xl bg-muted p-4">
        <h3 className="mb-3 font-display font-semibold text-foreground">{t("Game Results Awaiting Review", "Rezultatet e lojërave në pritje të shqyrtimit")}</h3>
        {reviewError ? <p role="alert" className="mb-3 text-sm text-destructive">{reviewError}</p> : null}
        {pendingResults.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("No game results are waiting for review.", "Nuk ka rezultate lojërash në pritje të shqyrtimit.")}</p>
        ) : (
          <div className="space-y-3">
            {pendingResults.map(({ assignment, result }) => {
              if (!result.id) return null;
              const rationale = reviewRationales[result.id] || "";
              const busy = reviewingResultId !== null;
              const savingThisResult = reviewingResultId === result.id;
              return (
                <div key={result.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {getChild(assignment.childId)?.name} · {getCatalogGameById(result.gameId)?.name || result.gameId}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {result.reviewStatus?.replace(/_/g, " ") || "legacy unreviewed"} · submitted by {result.submittedByRole || "unknown role"} · {formatAppDateTime(result.completedAt, lang)}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-900">
                      {result.reviewStatus === "correction_requested" ? "Correction requested" : "Needs review"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-foreground">
                    {isScoredGameResult(result) ? `Task score ${result.score}/100` : "Exploratory participation · not scored"} · {result.interactions} interactions · {Math.round(result.durationSeconds / 60)}m
                    {result.attentionSpan != null ? ` · Attention ${result.attentionSpan}/10` : ""}
                    {result.promptsNeeded != null ? ` · ${result.promptsNeeded} prompts` : ""}
                    {result.emotionalRegulation != null ? ` · Regulation ${result.emotionalRegulation}/10` : ""}
                    {result.frustrationEvents != null ? ` · ${result.frustrationEvents} frustration events` : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{result.trace ? t("Session replay available", "Riluajtja e seancës është në dispozicion") : t("Session summary only", "Vetëm përmbledhja e seancës")}</span>
                    <button
                      type="button"
                      onClick={() => setSessionReview({ assignment, page: Math.max(0, assignment.results.findIndex((entry) => entry.id === result.id)) })}
                      className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10"
                    >
                      {t("View session", "Shiko seancën")} →
                    </button>
                  </div>
                  <div className="mt-3">
                    <label htmlFor={`review-rationale-${result.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                      Rationale (required to reject or request correction)
                    </label>
                    <textarea
                      id={`review-rationale-${result.id}`}
                      value={rationale}
                      onChange={(event) => setReviewRationales((current) => ({ ...current, [result.id!]: event.target.value }))}
                      maxLength={2000}
                      rows={2}
                      className="w-full rounded-lg border border-border bg-background p-2 text-sm text-foreground"
                      placeholder="Add a brief reason if rejecting or requesting a correction"
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button disabled={busy} onClick={() => void handleResultReview(assignment.id, result.id!, "accepted")} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">
                      {savingThisResult ? "Saving..." : "Accept result"}
                    </button>
                    <button disabled={busy || !rationale.trim()} onClick={() => void handleResultReview(assignment.id, result.id!, "correction_requested")} className="rounded-lg bg-muted px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50">
                      Request correction
                    </button>
                    <button disabled={busy || !rationale.trim()} onClick={() => void handleResultReview(assignment.id, result.id!, "rejected")} className="rounded-lg border border-destructive/40 px-3 py-2 text-xs font-semibold text-destructive disabled:opacity-50">
                      Reject result
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <h3 className="mb-3 font-display font-semibold text-foreground">{t("Assignment Details", "Detajet e caktimit")}</h3>
      <div className="space-y-3">
        {filteredAssignments.map((assignment) => {
          const child = getChild(assignment.childId);
          const progress = assignment.gameIds.length > 0 ? Math.round((assignment.completedGames.length / assignment.gameIds.length) * 100) : 0;

          return (
            <div key={assignment.id} className="rounded-xl border border-border bg-card p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl">{child?.avatar}</span>
                  <span className="font-display font-bold text-foreground">{child?.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${assignment.type === "classwork" ? "bg-accent/20 text-foreground" : "bg-primary/10 text-foreground"}`}>{assignment.type}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${assignment.status === "completed" ? "bg-secondary/20 text-foreground" : assignment.status === "in-progress" ? "bg-accent/20 text-foreground" : "bg-muted text-muted-foreground"}`}>{assignment.status}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${assignment.therapistApproval === "approved" ? "bg-secondary/20 text-foreground" : assignment.therapistApproval === "adjusted" ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground"}`}>{assignment.therapistApproval}</span>
                </div>
                <span className="text-xs text-muted-foreground">{t("Due", "Afati")}: {formatAppDate(assignment.dueDate, lang)}</span>
              </div>

              <div className="mb-2 h-2 w-full rounded-full bg-muted">
                <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
              </div>

              <div className="mb-2 flex flex-wrap gap-2">
                {assignment.gameIds.map((gameId) => {
                  const game = getCatalogGameById(gameId);
                  const done = assignment.completedGames.includes(gameId);

                  return (
                    <div key={gameId} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs ${done ? "bg-secondary/30 text-foreground" : "bg-muted text-muted-foreground"}`}>
                      <span className={done ? "line-through" : ""}>{game?.emoji} {game?.name || gameId}</span>
                      <button onClick={() => removeGameFromAssignment(assignment.id, gameId)} className="rounded-full px-1 text-[10px] font-bold text-muted-foreground transition hover:bg-black/5 hover:text-foreground" title="Remove game from assignment">
                        X
                      </button>
                    </div>
                  );
                })}
              </div>

              {assignment.notes ? <p className="text-xs italic text-muted-foreground">{assignment.notes}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">Skill focus: {assignment.skillFocus.map((domain) => domain.replace("-", " ")).join(", ")}</p>

              {assignment.results.length > 0 ? (
                <div className="mt-2 space-y-2">
                  <div className="space-y-2">
                    {assignment.results.map((result, index) => (
                      <div key={result.id || `${result.gameId}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/70 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{getCatalogGameById(result.gameId)?.name || result.gameId}</p>
                          <p className="text-[11px] text-muted-foreground">{formatAppDateTime(result.completedAt, lang)} · {result.reviewStatus?.replace(/_/g, " ") || "legacy unreviewed"}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSessionReview({ assignment, page: index })}
                          className="shrink-0 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10"
                        >
                          {t("View session", "Shiko seancën")} →
                        </button>
                      </div>
                    ))}
                  </div>
                  {assignment.results.some((result) => result.reviewStatus !== "accepted") ? (
                    <p className="text-xs text-muted-foreground">
                      {assignment.results.filter((result) => result.reviewStatus !== "accepted").length} result(s) not yet accepted; excluded from clinical summaries and progression.
                    </p>
                  ) : null}
                  {(() => {
                    const reviewedResults = getAcceptedGameResults(assignment);
                    if (reviewedResults.length === 0) return null;
                    const scoredReviewedResults = reviewedResults.filter(isScoredGameResult);
                    return (
                      <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
                        <MetricTile label="Avg Score" value={scoredReviewedResults.length > 0 ? `${Math.round(scoredReviewedResults.reduce((sum, result) => sum + result.score, 0) / scoredReviewedResults.length)}` : "—"} />
                        <MetricTile label="Interactions" value={`${reviewedResults.reduce((sum, result) => sum + result.interactions, 0)}`} />
                        <MetricTile label="Play Time" value={`${Math.round(reviewedResults.reduce((sum, result) => sum + result.durationSeconds, 0) / 60)}m`} />
                        {reviewedResults.some((result) => result.attentionSpan != null) ? <MetricTile label="Attention" value={`${Math.round(reviewedResults.filter((result) => result.attentionSpan != null).reduce((sum, result) => sum + (result.attentionSpan || 0), 0) / reviewedResults.filter((result) => result.attentionSpan != null).length)}/10`} /> : null}
                        {reviewedResults.some((result) => result.emotionalRegulation != null) ? <MetricTile label="Emotion" value={`${Math.round(reviewedResults.filter((result) => result.emotionalRegulation != null).reduce((sum, result) => sum + (result.emotionalRegulation || 0), 0) / reviewedResults.filter((result) => result.emotionalRegulation != null).length)}/10`} /> : null}
                        {reviewedResults.some((result) => result.promptsNeeded != null) ? <MetricTile label="Prompts" value={`${(reviewedResults.filter((result) => result.promptsNeeded != null).reduce((sum, result) => sum + (result.promptsNeeded || 0), 0) / reviewedResults.filter((result) => result.promptsNeeded != null).length).toFixed(1)}`} /> : null}
                      </div>
                    );
                  })()}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      </>
      ) : null}
      {sessionReview ? (
        <ReviewBook
          assignment={{ ...sessionReview.assignment, childName: getChild(sessionReview.assignment.childId)?.name }}
          initialPage={sessionReview.page}
          onClose={() => setSessionReview(null)}
        />
      ) : null}
    </div>
  );
}

function MetricCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-center">
      <p className="text-lg font-bold text-foreground">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
      {note ? <p className="mt-1 text-[10px] text-muted-foreground">{note}</p> : null}
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted p-2 text-center">
      <p className="font-bold text-foreground">{value}</p>
      <p className="text-muted-foreground">{label}</p>
    </div>
  );
}

function ProfileLine({ label, values }: { label: string; values: string[] }) {
  if (values.length === 0) return null;

  return (
    <div className="mt-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xs text-foreground">{values.join(", ")}</p>
    </div>
  );
}
