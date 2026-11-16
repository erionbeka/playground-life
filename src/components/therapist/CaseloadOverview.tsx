import { useMemo } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { analyzeMonthlyPlanWeekOutcome, getPersonalizationSummary, getRecentAcceptedScoreTrend } from "@/lib/personalization";

type CaseloadStatus = "review" | "step-back" | "advance" | "active" | "stable";

export default function CaseloadOverview() {
  const { children, assignments } = useApp();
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
    progress: "Në zhvillim",
    signalsAdvance: "Sugjerime për përparim",
    signalsStepBack: "Sugjerime për më shumë mbështetje",
    goals: "Qëllimet aktive",
    noGoals: "Ende nuk ka qëllime aktive",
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
    progress: "In progress",
    signalsAdvance: "Plan advance suggestions",
    signalsStepBack: "Plan support suggestions",
    goals: "Active goals",
    noGoals: "No active goals yet",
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
      const monthlyReviews = childAssignments
        .filter((assignment) => assignment.monthlyPlan)
        .map(analyzeMonthlyPlanWeekOutcome)
        .filter(Boolean);
      const stepBackCount = monthlyReviews.filter((review) => review?.recommendation === "step-back").length;
      const advanceCount = monthlyReviews.filter((review) => review?.recommendation === "advance").length;
      const inProgress = childAssignments.filter((assignment) => assignment.status === "in-progress").length;
      const personalization = getPersonalizationSummary(child, assignments);
      const status: CaseloadStatus = pendingReview > 0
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

  const totals = useMemo(() => ({
    children: children.length,
    needsReview: summary.filter((entry) => entry.pendingReview > 0).length,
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
                  <p className="mt-1 text-[10px] text-muted-foreground">{entry.scoreTrend[0].gameName} · {entry.scoreTrend[0].completedAt}</p>
                  {entry.scoreTrend.length > 1 ? (
                    <p className="mt-1 text-[10px] text-muted-foreground">{entry.scoreTrend[entry.scoreTrend.length - 1].gameName} · {entry.scoreTrend[entry.scoreTrend.length - 1].completedAt}</p>
                  ) : null}
                </>
              ) : (
                <p className="py-5 text-center text-xs text-muted-foreground">{copy.noScores}</p>
              )}
            </div>

            <div className="mt-3 rounded-xl bg-muted p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{copy.goals}</p>
              <div className="mt-2 space-y-1">
                {entry.activeGoals.length > 0 ? entry.activeGoals.slice(0, 3).map((goal) => (
                  <p key={goal.id} className="text-xs text-foreground">{goal.title} ({goal.domain})</p>
                )) : <p className="text-xs text-muted-foreground">{copy.noGoals}</p>}
              </div>
            </div>
          </section>
        ))}
      </div>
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
