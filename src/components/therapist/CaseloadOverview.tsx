import { useMemo, useRef, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TherapyGoalEvidence, HomeworkAssignment, useApp } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { analyzeMonthlyPlanWeekOutcome, findAcceptedGameResultLocation, getPersonalizationSummary, getRecentAcceptedScoreTrend } from "@/lib/personalization";
import ReviewBook from "./ReviewBook";
import { getPendingResultReviewCount } from "@/lib/therapistQueues";
import { formatAppDate, formatAppDateTime } from "@/lib/dateTime";

type CaseloadStatus = "review" | "step-back" | "advance" | "active" | "stable";

export default function CaseloadOverview() {
  const { children, assignments, listGoalEvidence } = useApp();
  const [expandedGoalId, setExpandedGoalId] = useState<string | null>(null);
  const [goalEvidence, setGoalEvidence] = useState<TherapyGoalEvidence[]>([]);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState(false);
  const evidenceRequestId = useRef(0);
  const [sessionReview, setSessionReview] = useState<{ assignment: HomeworkAssignment & { childName?: string }; page: number } | null>(null);

  const toggleGoalEvidence = async (goalId: string) => {
    const requestId = ++evidenceRequestId.current;
    if (expandedGoalId === goalId) {
      setExpandedGoalId(null);
      setGoalEvidence([]);
      setEvidenceError(false);
      return;
    }
    setExpandedGoalId(goalId);
    setGoalEvidence([]);
    setEvidenceError(false);
    setEvidenceLoading(true);
    try {
      const rows = await listGoalEvidence(goalId);
      if (evidenceRequestId.current === requestId) {
        setGoalEvidence([...rows].sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt)));
      }
    } catch {
      if (evidenceRequestId.current === requestId) setEvidenceError(true);
    } finally {
      if (evidenceRequestId.current === requestId) setEvidenceLoading(false);
    }
  };
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const copy = sq ? {
    title: "Përmbledhje e rasteve",
    intro: "Shiko aktivitetet e fundit dhe çështjet që presin shqyrtim.",
    children: "Fëmijët",
    review: "Kërkojnë shqyrtim",
    advance: "Sinjale për përparim",
    trend: "Sinjale për më shumë mbështetje",
    recommended: "Vështirësia e sugjeruar",
    pending: "Miratime në pritje",
    resultsToReview: "Rezultate për shqyrtim",
    progress: "Në zhvillim",
    signalsAdvance: "Sugjerime për përparim",
    signalsStepBack: "Sugjerime për më shumë mbështetje",
    goals: "Qëllimet aktive",
    noGoals: "Ende nuk ka qëllime aktive",
    viewEvidence: "Dëshmitë",
    hideEvidence: "Mbyll",
    noEvidence: "Nuk ka dëshmi të regjistruara.",
    evidenceError: "Dëshmitë nuk u ngarkuan.",
    observed: "Vëzhguar",
    recorded: "Regjistruar",
    loading: "Duke u ngarkuar…",
    therapist: "Terapist",
    admin: "Administrator",
    clinicStaff: "Stafi i klinikës",
    otherEvidence: "Tjetër",
    openSession: "Hap seancën",
    sessionUnavailable: "Seanca e lidhur nuk është më e disponueshme.",
    viewRecordedSession: "Shiko seancën",
    activity: "Rezultatet e fundit të aktiviteteve",
    accepted: "I njëjti aktivitet · 6 seancat e fundit të pranuara",
    noScores: "Nuk ka ende rezultate të pranuara me pikë.",
    session: "Seanca",
    taskScore: "Rezultati i aktivitetit",
    reviewStatus: "Shqyrtim në pritje",
    stepBackStatus: "Plani sugjeron më shumë mbështetje",
    advanceStatus: "Plani sugjeron shqyrtim për përparim",
    activeStatus: "Ka aktivitete në zhvillim",
    stableStatus: "Pa sinjale të reja nga planet",
  } : {
    title: "Caseload Overview",
    intro: "See recent activity and items waiting for review.",
    children: "Children",
    review: "Needs Review",
    advance: "Advance Signals",
    trend: "Additional Support Signals",
    recommended: "Suggested difficulty",
    pending: "Pending approvals",
    resultsToReview: "Results to review",
    progress: "In progress",
    signalsAdvance: "Plan advance suggestions",
    signalsStepBack: "Plan support suggestions",
    goals: "Active goals",
    noGoals: "No active goals yet",
    viewEvidence: "Evidence",
    hideEvidence: "Close",
    noEvidence: "No evidence recorded.",
    evidenceError: "Evidence could not be loaded.",
    observed: "Observed",
    recorded: "Recorded",
    loading: "Loading…",
    therapist: "Therapist",
    admin: "Administrator",
    clinicStaff: "Clinic staff",
    otherEvidence: "Other",
    openSession: "Open session",
    sessionUnavailable: "The linked session is no longer available.",
    viewRecordedSession: "View session",
    activity: "Recent activity scores",
    accepted: "Same activity · last 6 accepted sessions",
    noScores: "No accepted scored results yet.",
    session: "Session",
    taskScore: "Activity score",
    reviewStatus: "Review pending",
    stepBackStatus: "Plan suggests additional support",
    advanceStatus: "Plan suggests review for progression",
    activeStatus: "Activities in progress",
    stableStatus: "No new plan signals",
  };

  const summary = useMemo(
    () => children.map((child) => {
      const childAssignments = assignments.filter((assignment) => assignment.childId === child.id);
      const pendingReview = childAssignments.filter((assignment) => assignment.therapistApproval === "pending").length;
      const pendingResultReview = getPendingResultReviewCount(childAssignments);
      const monthlyReviews = childAssignments
        .filter((assignment) => assignment.monthlyPlan)
        .map(analyzeMonthlyPlanWeekOutcome)
        .filter(Boolean);
      const stepBackCount = monthlyReviews.filter((review) => review?.recommendation === "step-back").length;
      const advanceCount = monthlyReviews.filter((review) => review?.recommendation === "advance").length;
      const inProgress = childAssignments.filter((assignment) => assignment.status === "in-progress").length;
      const personalization = getPersonalizationSummary(child, assignments);
      const status: CaseloadStatus = pendingReview > 0 || pendingResultReview > 0
        ? "review"
        : stepBackCount > 0
          ? "step-back"
          : advanceCount > 0
            ? "advance"
            : inProgress > 0
              ? "active"
              : "stable";

      return {
        child,
        pendingReview,
        pendingResultReview,
        stepBackCount,
        advanceCount,
        inProgress,
        recommendedDifficulty: personalization.recommendedDifficulty,
        status,
        activeGoals: child.therapyGoals.filter((goal) => goal.status === "active"),
        scoreTrend: getRecentAcceptedScoreTrend(assignments, child.id),
      };
    }),
    [assignments, children]
  );

  const openRecordedSession = (childId: string, resultId?: string) => {
    if (!resultId) return;
    const location = findAcceptedGameResultLocation(assignments, childId, resultId);
    if (!location) return;
    const child = children.find((entry) => entry.id === childId);
    setSessionReview({ assignment: { ...location.assignment, childName: child?.name }, page: location.page });
  };

  const getEvidenceTypeLabel = (type: TherapyGoalEvidence["evidenceType"]) => {
    if (type === "therapist_observation") return sq ? "Vëzhgim i terapistit" : "Therapist observation";
    if (type === "caregiver_report") return sq ? "Raport i kujdestarit" : "Caregiver report";
    if (type === "reviewed_activity") return sq ? "Aktivitet i shqyrtuar" : "Reviewed activity";
    return copy.otherEvidence;
  };

  const getActorRoleLabel = (role?: TherapyGoalEvidence["actorRole"]) => {
    if (role === "therapist") return copy.therapist;
    if (role === "admin") return copy.admin;
    return copy.clinicStaff;
  };

  const totals = useMemo(() => ({
    children: children.length,
    needsReview: summary.filter((entry) => entry.pendingReview > 0 || entry.pendingResultReview > 0).length,
    readyToAdvance: summary.filter((entry) => entry.advanceCount > 0).length,
    highSupport: summary.filter((entry) => entry.stepBackCount > 0).length,
  }), [children.length, summary]);

  const statusLabel: Record<CaseloadStatus, string> = {
    review: copy.reviewStatus,
    "step-back": copy.stepBackStatus,
    advance: copy.advanceStatus,
    active: copy.activeStatus,
    stable: copy.stableStatus,
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-lg font-bold text-foreground">{copy.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{copy.intro}</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label={copy.children} value={String(totals.children)} />
        <SummaryCard label={copy.review} value={String(totals.needsReview)} />
        <SummaryCard label={copy.advance} value={String(totals.readyToAdvance)} />
        <SummaryCard label={copy.trend} value={String(totals.highSupport)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {summary.map((entry) => (
          <section key={entry.child.id} aria-label={entry.child.name} className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="text-3xl" aria-hidden="true">{entry.child.avatar}</span>
                <div className="min-w-0">
                  <p className="truncate font-display font-bold text-foreground">{entry.child.name}</p>
                  <p className="text-xs text-muted-foreground">{copy.recommended}: {entry.recommendedDifficulty}</p>
                </div>
              </div>
              <span className={`max-w-[55%] rounded-full px-2 py-1 text-right text-[10px] font-semibold ${
                entry.status === "review"
                  ? "bg-amber-100 text-amber-800"
                  : entry.status === "step-back"
                    ? "bg-destructive/10 text-destructive"
                    : entry.status === "advance"
                      ? "bg-secondary/20 text-foreground"
                      : "bg-muted text-muted-foreground"
              }`}>
                {statusLabel[entry.status]}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <p>{copy.pending}: {entry.pendingReview}</p>
              <p>{copy.resultsToReview}: {entry.pendingResultReview}</p>
              <p>{copy.progress}: {entry.inProgress}</p>
              <p>{copy.signalsAdvance}: {entry.advanceCount}</p>
              <p>{copy.signalsStepBack}: {entry.stepBackCount}</p>
            </div>

            <div className="mt-4 rounded-xl border border-border bg-background p-3">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">{copy.activity}</h3>
                <span className="text-[10px] text-muted-foreground">{copy.accepted}</span>
              </div>
              {entry.scoreTrend.length > 0 ? (
                <>
                  <div className="h-36 w-full" role="img" aria-label={`${copy.activity}: ${entry.scoreTrend.map((point) => `${copy.session} ${point.session}, ${point.gameName}, ${point.score}%`).join("; ")}`}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={entry.scoreTrend} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                        <XAxis dataKey="session" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} width={30} />
                        <Tooltip
                          formatter={(value) => [`${value}%`, copy.taskScore]}
                          labelFormatter={(label) => `${copy.session} ${label}`}
                        />
                        <Line type="monotone" dataKey="score" name={copy.taskScore} stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2 space-y-1">
                    {entry.scoreTrend.map((point) => (
                      <div key={point.id || `${point.session}-${point.completedAt}`} className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="min-w-0 truncate text-muted-foreground">{copy.session} {point.session} · {formatAppDate(point.completedAt, lang)} · {point.score}%</span>
                        {point.id ? (
                          <button type="button" onClick={() => openRecordedSession(entry.child.id, point.id)} className="shrink-0 font-semibold text-primary underline-offset-2 hover:underline">
                            {copy.viewRecordedSession}
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="py-5 text-center text-xs text-muted-foreground">{copy.noScores}</p>
              )}
            </div>

            <div className="mt-3 rounded-xl bg-muted p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{copy.goals}</p>
              <div className="mt-2 space-y-1">
                {entry.activeGoals.length > 0 ? entry.activeGoals.slice(0, 3).map((goal) => (
                  <div key={goal.id} className="rounded-lg bg-background p-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 text-xs text-foreground">{goal.title} ({goal.domain})</p>
                      <button type="button" onClick={() => toggleGoalEvidence(goal.id)} aria-expanded={expandedGoalId === goal.id} className="shrink-0 text-[10px] font-semibold text-primary underline-offset-2 hover:underline">
                        {expandedGoalId === goal.id ? copy.hideEvidence : copy.viewEvidence}
                      </button>
                    </div>
                    {expandedGoalId === goal.id ? (
                      <div className="mt-2 space-y-2 border-t border-border pt-2">
                        {evidenceLoading ? <p className="text-[10px] text-muted-foreground">{copy.loading}</p> : null}
                        {evidenceError ? <p role="alert" className="text-[10px] text-destructive">{copy.evidenceError}</p> : null}
                        {!evidenceLoading && !evidenceError && goalEvidence.length === 0 ? <p className="text-[10px] text-muted-foreground">{copy.noEvidence}</p> : null}
                        {goalEvidence.slice(0, 5).map((item) => (
                          <article key={item.id} className="rounded-md border border-border p-2 text-[10px] text-muted-foreground">
                            <p className="font-semibold text-foreground">{getEvidenceTypeLabel(item.evidenceType)}</p>
                            <p>{copy.observed}: {formatAppDateTime(item.observedAt, lang)}</p>
                            <p>{copy.recorded}: {item.createdAt ? formatAppDateTime(item.createdAt, lang) : "—"} · {getActorRoleLabel(item.actorRole)}</p>
                            <p>{item.setting} · {item.measure}</p>
                            <p className="mt-1 whitespace-pre-wrap text-foreground">{item.summary}</p>
                            {item.gameResultId ? (
                              <div className="mt-1 flex items-center justify-between gap-2">
                                <span>{item.linkedGameId || (sq ? "Aktivitet" : "Activity")}{typeof item.linkedGameScore === "number" ? ` · ${item.linkedGameScore}` : ""}</span>
                                {findAcceptedGameResultLocation(assignments, entry.child.id, item.gameResultId) ? (
                                  <button type="button" onClick={() => openRecordedSession(entry.child.id, item.gameResultId)} className="shrink-0 font-semibold text-primary underline-offset-2 hover:underline">{copy.openSession}</button>
                                ) : (
                                  <span>{copy.sessionUnavailable}</span>
                                )}
                              </div>
                            ) : null}
                          </article>
                        ))}
                        {goalEvidence.length > 5 ? <p className="text-[10px] text-muted-foreground">+{goalEvidence.length - 5} more in Children → goal evidence.</p> : null}
                      </div>
                    ) : null}
                  </div>
                )) : <p className="text-xs text-muted-foreground">{copy.noGoals}</p>}
              </div>
            </div>
          </section>
        ))}
      </div>
      {sessionReview ? (
        <ReviewBook
          assignment={sessionReview.assignment}
          initialPage={sessionReview.page}
          onClose={() => setSessionReview(null)}
        />
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted p-4 text-center">
      <p className="text-2xl font-bold text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
