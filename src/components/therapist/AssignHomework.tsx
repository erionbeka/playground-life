import { useLanguage } from "@/context/LanguageContext";
import { useEffect, useMemo, useState } from "react";
import { SkillDomain, useApp } from "@/context/AppContext";
import { categoryMeta, GameCategory, Difficulty } from "@/data/games";
import { useCatalog } from "@/lib/customCatalog";
import { motion, AnimatePresence } from "framer-motion";
import { buildMonthlyPlan, getPersonalizationSummary } from "@/lib/personalization";
import { getGameSkillDomains } from "@/lib/skills";
import { filterCatalogGames } from "@/lib/catalogFilters";
import { formatAppDate } from "@/lib/dateTime";

const categories = Object.entries(categoryMeta) as [GameCategory, typeof categoryMeta[GameCategory]][];
type CatalogPathway = "recommended" | "goal-based" | "recent-success" | "needs-generalization" | "all";

const relationshipLabels: Record<string, string> = {
  parent: "Parent",
  sibling: "Sibling",
  grandparent: "Grandparent",
  "aunt-uncle": "Aunt/Uncle",
  other: "Other",
};

export default function AssignHomework() {
  const { lang } = useLanguage();
  const t = (en: string, sq: string) => lang === "sq" ? sq : en;
  const { children, assignments, createAssignments, approveAssignment } = useApp();
  const catalog = useCatalog();
  const [childId, setChildId] = useState(children[0]?.id || "");
  const [selectedGames, setSelectedGames] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [mode, setMode] = useState<"single" | "shared">("shared");
  const [planType, setPlanType] = useState<"single" | "monthly">("single");
  const [supportLevel, setSupportLevel] = useState<"high" | "moderate" | "light">("moderate");
  const [notes, setNotes] = useState("");
  const [assignedFamilyMemberId, setAssignedFamilyMemberId] = useState<string>("");
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 3);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [filterCategory, setFilterCategory] = useState<GameCategory | "all">("all");
  const [catalogPathway, setCatalogPathway] = useState<CatalogPathway>("recommended");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assignError, setAssignError] = useState("");
  const [approvalSavingId, setApprovalSavingId] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState("");

  const selectedChild = children.find((child) => child.id === childId);
  const activeGoalDomains = useMemo<SkillDomain[]>(
    () => Array.from(new Set((selectedChild?.therapyGoals || []).filter((goal) => goal.status === "active").map((goal) => goal.domain))),
    [selectedChild]
  );
  const availableGames = useMemo(
    () => catalog.filter((game) => (mode === "shared" ? game.supportsShared : true)),
    [catalog, mode]
  );
  const personalization = useMemo(
    () => (selectedChild ? getPersonalizationSummary(selectedChild, assignments, availableGames) : null),
    [assignments, availableGames, selectedChild]
  );

  const personalizedOrder = useMemo(
    () => personalization?.recommendedGames.map((game) => game.id) || availableGames.map((game) => game.id),
    [availableGames, personalization]
  );

  const pathwayGames = useMemo(() => {
    const recommendedIds = new Set(personalization?.recommendedGames.slice(0, 18).map((game) => game.id) || []);
    const masteredIds = new Set(personalization?.masteredGameIds || []);
    const activeGoalDomainsSet = new Set(activeGoalDomains);
    const challengeCategories = new Set(personalization?.nextChallengeCategories || []);

    switch (catalogPathway) {
      case "recommended":
        return availableGames.filter((game) => recommendedIds.has(game.id));
      case "goal-based":
        return availableGames.filter((game) => getGameSkillDomains(game.id).some((domain) => activeGoalDomainsSet.has(domain)));
      case "recent-success":
        return availableGames.filter((game) => masteredIds.has(game.id));
      case "needs-generalization":
        return availableGames.filter((game) => challengeCategories.has(game.category) || !masteredIds.has(game.id));
      default:
        return availableGames;
    }
  }, [activeGoalDomains, availableGames, catalogPathway, personalization]);

  const filteredGames = useMemo(
    () => filterCatalogGames(pathwayGames, filterCategory, personalizedOrder),
    [filterCategory, pathwayGames, personalizedOrder]
  );

  const categoryCounts = useMemo(
    () =>
      categories.reduce<Record<string, number>>((counts, [key]) => {
        counts[key] = pathwayGames.filter((game) => game.category === key).length;
        return counts;
      }, {}),
    [pathwayGames]
  );

  useEffect(() => {
    setSelectedGames((current) => current.filter((gameId) => availableGames.some((game) => game.id === gameId)));
  }, [availableGames]);

  useEffect(() => {
    if (personalization) {
      setDifficulty(personalization.recommendedDifficulty);
    }
  }, [personalization]);

  const selectedSkillFocus = useMemo<SkillDomain[]>(() => {
    const fromGames = Array.from(new Set(selectedGames.flatMap((gameId) => getGameSkillDomains(gameId))));
    if (fromGames.length > 0) return fromGames;
    if (activeGoalDomains.length > 0) return activeGoalDomains;
    return ["attention"];
  }, [activeGoalDomains, selectedGames]);

  const pendingApprovals = useMemo(
    () => assignments.filter((assignment) => assignment.childId === childId && assignment.type === "homework" && assignment.therapistApproval === "pending"),
    [assignments, childId]
  );
  const handleApproval = async (assignmentId: string, approval: "approved" | "adjusted") => {
    if (approvalSavingId) return;
    setApprovalSavingId(assignmentId);
    setApprovalError("");
    try {
      await approveAssignment(assignmentId, approval, approval === "adjusted" ? difficulty : undefined);
    } catch (error) {
      setApprovalError(error instanceof Error ? error.message : t("Could not save the approval.", "Miratimi nuk u ruajt."));
    } finally {
      setApprovalSavingId(null);
    }
  };

  const monthlyPlanPreview = useMemo(
    () => (
      selectedChild && personalization
        ? buildMonthlyPlan(selectedChild, assignments, selectedGames, personalization.recommendedGames, selectedSkillFocus, difficulty, mode)
        : []
    ),
    [assignments, difficulty, mode, personalization, selectedChild, selectedGames, selectedSkillFocus]
  );

  const toggleGame = (gameId: string) => {
    setSelectedGames((current) => (
      current.includes(gameId)
        ? current.filter((entry) => entry !== gameId)
        : [...current, gameId]
    ));
  };

  const applyPersonalizedPlan = () => {
    if (!personalization) return;

    const rotatedCategories = new Set(personalization.rotationCategories);
    const suggestedGames = personalization.recommendedGames
      .filter((game) =>
        game.difficulty === personalization.recommendedDifficulty ||
        rotatedCategories.has(game.category) ||
        personalization.preferredCategories.includes(game.category)
      )
      .slice(0, 5)
      .map((game) => game.id);

    setSelectedGames(suggestedGames);
    setDifficulty(personalization.recommendedDifficulty);
    setFilterCategory("all");
    setCatalogPathway("recommended");
    if (!notes.trim()) {
      setNotes(`Progressive plan focused on ${personalization.progressionStage} stage goals.`);
    }
  };

  const handleAssign = async () => {
    if (!childId || selectedGames.length === 0 || !personalization || saving) return;
    const isMonthly = planType === "monthly";
    if (isMonthly && monthlyPlanPreview.length !== 4) {
      setAssignError(t("The monthly plan could not be prepared. Nothing was assigned.", "Plani mujor nuk u përgatit. Nuk u caktua asgjë."));
      return;
    }

    setSaving(true);
    setAssignError("");
    const batch: Parameters<typeof createAssignments>[0] = [];
    const createHomework = (
      assignmentDueDate: string,
      weekNumber?: number,
      weekDifficulty: Difficulty = difficulty,
      weekGames: string[] = selectedGames,
      monthlyPlanWeek?: NonNullable<ReturnType<typeof buildMonthlyPlan>[number]>
    ) => {
      const stageLabel = weekNumber ? `Week ${weekNumber} - ${weekDifficulty}` : `Stage - ${weekDifficulty}`;
      const assignmentNotes = monthlyPlanWeek
        ? [stageLabel, monthlyPlanWeek.objective, `Support level: ${monthlyPlanWeek.supportLevel}`, `Decision: ${monthlyPlanWeek.progressionDecision}`, notes].filter(Boolean).join(" - ")
        : [stageLabel, notes].filter(Boolean).join(" - ");

      batch.push({
        childId,
        type: "homework",
        gameIds: weekGames,
        difficulty: weekDifficulty,
        mode,
        notes: assignmentNotes,
        dueDate: assignmentDueDate,
        assignedFamilyMemberId: assignedFamilyMemberId || undefined,
        skillFocus: Array.from(new Set([...selectedSkillFocus, ...weekGames.flatMap((gameId) => getGameSkillDomains(gameId))])),
        supportLevel,
        systemSuggestedDifficulty: personalization.recommendedDifficulty,
        monthlyPlan: monthlyPlanWeek ? {
          weekNumber: monthlyPlanWeek.weekNumber,
          objective: monthlyPlanWeek.objective,
          rationale: monthlyPlanWeek.rationale,
          progressionDecision: monthlyPlanWeek.progressionDecision,
          supportLevel: monthlyPlanWeek.supportLevel,
          sessionLengthMinutes: monthlyPlanWeek.sessionLengthMinutes,
          adultSupport: monthlyPlanWeek.adultSupport,
          familyGuidance: monthlyPlanWeek.familyGuidance,
          successMarkers: monthlyPlanWeek.successMarkers,
        } : undefined,
      });
    };

    if (isMonthly) {
      const [year, month, day] = dueDate.split("-").map(Number);
      const baseDate = new Date(Date.UTC(year, month - 1, day));
      monthlyPlanPreview.forEach((weekPlan, index) => {
        const nextDate = new Date(baseDate);
        nextDate.setUTCDate(baseDate.getUTCDate() + index * 7);
        createHomework(nextDate.toISOString().slice(0, 10), index + 1, weekPlan.difficulty, weekPlan.gameIds, weekPlan);
      });
    } else {
      createHomework(dueDate, undefined, difficulty, selectedGames);
    }

    try {
      await createAssignments(batch);
      setSelectedGames([]);
      setNotes("");
      setSuccess(true);
      window.setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
      setAssignError(error instanceof Error ? error.message : t("The assignment could not be saved. Your selections are still here.", "Caktimi nuk u ruajt. Përzgjedhjet janë ende këtu."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <h2 className="mb-6 font-display text-lg font-bold text-foreground">{t("Plan a session", "Planifiko seancën")}</h2>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold text-foreground">{t("Child", "Fëmija")}</label>
            <select value={childId} onChange={(event) => { setChildId(event.target.value); setAssignedFamilyMemberId(""); }} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.avatar} {child.name}
                </option>
              ))}
            </select>
          </div>

          {personalization ? (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <p className="text-xs font-semibold text-primary">{t("Suggested plan", "Plani i sugjeruar")}</p>
              <p className="mt-1 font-display text-base font-bold capitalize text-foreground">
                {personalization.progressionStage} · {personalization.recommendedDifficulty}
              </p>
              <button onClick={applyPersonalizedPlan} className="mt-3 w-full touch-target rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
                {t("Use suggested games", "Përdor lojërat e sugjeruara")}
              </button>
              <details className="mt-3 border-t border-primary/10 pt-2 text-xs">
                <summary className="touch-target cursor-pointer font-semibold text-muted-foreground">
                  {t("Recommendation details", "Detajet e rekomandimit")}
                </summary>
                <p className="mt-2 font-semibold text-foreground">
                  {t("Readiness", "Gatishmëria")}: {personalization.readiness.stage} · {personalization.readiness.supportNeed}
                </p>
                <p className="mt-1 text-muted-foreground">{personalization.therapistSummary}</p>
                <p className="mt-1 text-muted-foreground">
                  {t("Recent average", "Mesatarja e fundit")}: {personalization.avgScore}% · {personalization.completedGamesCount} {t("completed games", "lojëra të përfunduara")}
                </p>
                <p className="mt-1 text-muted-foreground">
                  {t("Skill focus", "Fokusi i aftësive")}: {selectedSkillFocus.map((domain) => domain.replace("-", " ")).join(", ")}
                </p>
                {personalization.preferredCategories.length > 0 ? <p className="mt-1 text-muted-foreground">{t("Strengths", "Pikat e forta")}: {personalization.preferredCategories.map((category) => categoryMeta[category].label).join(", ")}</p> : null}
                {personalization.nextChallengeCategories.length > 0 ? <p className="mt-1 text-muted-foreground">{t("Next challenge", "Sfida e radhës")}: {personalization.nextChallengeCategories.map((category) => categoryMeta[category].label).join(", ")}</p> : null}
                {personalization.rotationCategories.length > 0 ? <p className="mt-1 text-muted-foreground">{t("Rotate into", "Përfshi edhe")}: {personalization.rotationCategories.map((category) => categoryMeta[category].label).join(", ")}</p> : null}
                {personalization.recommendationReasons.length > 0 ? (
                  <div className="mt-2 space-y-1 text-muted-foreground">
                    <p className="font-semibold">{t("Why suggested", "Pse u sugjerua")}</p>
                    {personalization.recommendationReasons.slice(0, 3).map((reason) => <p key={reason}>• {reason}</p>)}
                  </div>
                ) : null}
              </details>
            </div>
          ) : null}

          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t("Assign View", "Pamja e caktimit")}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{showAdvanced ? "Advanced planning" : "Quick assign"}</p>
              </div>
              <button
                onClick={() => setShowAdvanced((current) => !current)}
                className="touch-target rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-foreground"
              >
                {showAdvanced ? "Hide extras" : "Show more"}
              </button>
            </div>
          </div>

          {pendingApprovals.length > 0 ? (
            <div className="rounded-xl border border-amber-300/50 bg-amber-50/80 p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700">{t("Pending Approval Queue", "Lista e caktimeve në pritje të miratimit")}</p>
              {approvalError ? <p role="alert" className="mt-2 text-xs text-destructive">{approvalError}</p> : null}
              <div className="mt-3 space-y-2">
                {pendingApprovals.slice(0, 3).map((assignment) => (
                  <div key={assignment.id} className="rounded-lg bg-white/80 p-3 text-xs text-foreground">
                    <p className="font-semibold">{assignment.gameIds.length} games · {assignment.difficulty} · {t("Due", "Afati")} {formatAppDate(assignment.dueDate, lang)}</p>
                    <p className="mt-1 text-muted-foreground">
                      Focus: {assignment.skillFocus.map((domain) => domain.replace("-", " ")).join(", ")}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => void handleApproval(assignment.id, "approved")} disabled={approvalSavingId !== null} className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-60">
                        {approvalSavingId === assignment.id ? t("Saving…", "Duke ruajtur…") : "Approve"}
                      </button>
                      <button type="button" onClick={() => void handleApproval(assignment.id, "adjusted")} disabled={approvalSavingId !== null} className="rounded-lg bg-muted px-3 py-1.5 font-semibold text-foreground disabled:opacity-60">
                        Approve + {difficulty}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm font-semibold text-foreground">{t("Plan Length", "Kohëzgjatja e planit")}</label>
            <div className="flex gap-2">
              <button onClick={() => setPlanType("single")} className={`touch-target rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${planType === "single" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                One Time
              </button>
              <button onClick={() => setPlanType("monthly")} className={`touch-target rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${planType === "monthly" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                Monthly Plan
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-foreground">{planType === "monthly" ? "Start Date" : "Due Date"}</label>
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" />
            {planType === "monthly" ? (
              <p className="mt-2 text-xs text-muted-foreground">Creates 4 weekly assignments with objectives, support guidance, and therapist review points.</p>
            ) : null}
          </div>

          {showAdvanced ? (
            <>
              {selectedChild && selectedChild.familyMembers.length > 0 ? (
                <div>
                  <label className="mb-1 block text-sm font-semibold text-foreground">{t("Assign to Family Member", "Cakto te anëtari i familjes")}</label>
                  <select value={assignedFamilyMemberId} onChange={(event) => setAssignedFamilyMemberId(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                    <option value="">{t("Anyone in family", "Cilido anëtar i familjes")}</option>
                    {selectedChild.familyMembers.map((familyMember) => (
                      <option key={familyMember.id} value={familyMember.id}>
                        {familyMember.avatar} {familyMember.name} ({relationshipLabels[familyMember.relationship] || familyMember.relationship})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">{t("Difficulty", "Vështirësia")}</label>
                <div className="flex gap-2">
                  {(["easy", "medium", "hard"] as Difficulty[]).map((entry) => (
                    <button key={entry} onClick={() => setDifficulty(entry)} className={`touch-target rounded-lg px-4 py-2 text-sm font-semibold capitalize transition-colors ${difficulty === entry ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                      {entry}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">{t("Mode", "Mënyra")}</label>
                <div className="flex gap-2">
                  <button onClick={() => setMode("single")} className={`touch-target rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${mode === "single" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                    Solo
                  </button>
                  <button onClick={() => setMode("shared")} className={`touch-target rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${mode === "shared" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                    With Family
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">{t("Therapist Support Level", "Niveli i mbështetjes nga terapisti")}</label>
                <div className="flex gap-2">
                  {(["high", "moderate", "light"] as const).map((entry) => (
                    <button key={entry} onClick={() => setSupportLevel(entry)} className={`touch-target rounded-lg px-4 py-2 text-sm font-semibold capitalize transition-colors ${supportLevel === entry ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                      {entry}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  High keeps more cues visible. Light removes more prompts for model-copying, shape builds, and tap challenges.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">{t("Notes for Family", "Shënime për familjen")}</label>
                <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="Tips, focus areas..." />
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-muted p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t("Quick assign settings", "Cilësimet e caktimit të shpejtë")}</p>
              <p className="mt-2 text-sm text-foreground">
                {difficulty} difficulty, {mode === "shared" ? "with family" : "solo"}, {supportLevel} support
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Open advanced planning if you want to manually change support, family member assignment, or therapist notes.
              </p>
            </div>
          )}

          <div className="rounded-xl bg-muted p-4">
            <p className="mb-1 text-sm font-semibold text-foreground">Selected: {selectedGames.length} games</p>
            <div className="flex flex-wrap gap-1">
              {selectedGames.map((gameId) => {
                const game = availableGames.find((entry) => entry.id === gameId) || catalog.find((entry) => entry.id === gameId);
                return game ? (
                  <span key={gameId} className="rounded-full bg-primary/10 px-2 py-1 text-xs text-foreground">
                    {game.emoji} {game.name}
                  </span>
                ) : null;
              })}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t("Catalog Pathway", "Rrugëtimi në katalog")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {([
                ["recommended", "Recommended"],
                ["goal-based", "Goal-Based"],
                ["recent-success", "Recent Success"],
                ["needs-generalization", "Needs Generalization"],
                ["all", "All Games"],
              ] as Array<[CatalogPathway, string]>).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setCatalogPathway(key)}
                  className={`touch-target rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${catalogPathway === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Start from the pathway first, then narrow by category only if needed.
              </p>
            </div>

          {planType === "monthly" && monthlyPlanPreview.length > 0 ? (
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{t("Monthly Program Preview", "Parapamja e programit mujor")}</p>
              <div className="mt-3 space-y-3">
                {monthlyPlanPreview.map((week) => (
                  <div key={`week-${week.weekNumber}`} className="rounded-xl bg-muted p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-foreground">Week {week.weekNumber}: {week.objective}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{week.rationale}</p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-foreground">{week.difficulty}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                      <p>Support: {week.supportLevel}</p>
                      <p>Assigned support: {supportLevel}</p>
                      <p>Adult role: {week.adultSupport}</p>
                      <p>Session: {week.sessionLengthMinutes} min</p>
                      <p>Decision: {week.progressionDecision}</p>
                    </div>
                    <p className="mt-2 text-[11px] text-foreground">Family guidance: {week.familyGuidance[0]}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Success marker: {week.successMarkers[0]}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <button onClick={handleAssign} disabled={saving || selectedGames.length === 0 || !childId} className="touch-target w-full rounded-xl bg-primary py-3 text-base font-bold text-primary-foreground disabled:opacity-50">
            {saving ? t("Saving…", "Duke ruajtur…") : planType === "monthly" ? `Create Progressive Monthly Plan (${selectedGames.length} games)` : `Assign Homework (${selectedGames.length} games)`}
          </button>

          {assignError ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{assignError}</p> : null}

          <AnimatePresence>
            {success ? (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg bg-secondary/20 py-2 text-center text-sm font-semibold text-foreground">
                {planType === "monthly" ? "Progressive monthly homework plan created!" : "Homework assigned!"}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-2">
            <button onClick={() => setFilterCategory("all")} aria-pressed={filterCategory === "all"} className={`touch-target rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${filterCategory === "all" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {mode === "shared" ? "Shared Games" : "All"}
            </button>
            {categories.map(([key, meta]) => (
              <button key={key} onClick={() => setFilterCategory(key)} aria-pressed={filterCategory === key} className={`touch-target rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${filterCategory === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {meta.emoji} {meta.label} ({categoryCounts[key] || 0})
              </button>
            ))}
          </div>

          {filteredGames.length > 0 ? (
            <div className="grid max-h-[520px] grid-cols-2 gap-2 overflow-y-auto pr-2 sm:grid-cols-3 md:grid-cols-4">
              {filteredGames.map((game) => {
                const isRecommended = personalization?.recommendedGames.slice(0, 6).some((entry) => entry.id === game.id);
                const isMastered = personalization?.masteredGameIds.includes(game.id) || false;

                return (
                  <button
                    key={game.id}
                    onClick={() => toggleGame(game.id)}
                    aria-pressed={selectedGames.includes(game.id)}
                    className={`touch-target rounded-xl border-2 p-3 text-left transition-all ${
                      selectedGames.includes(game.id)
                        ? "border-primary bg-primary/10 shadow-md"
                        : "border-border bg-card hover:border-primary/30"
                    }`}
                  >
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <span className="text-2xl">{game.emoji}</span>
                      <div className="flex flex-col items-end gap-0.5">
                        {isRecommended ? <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">{t("Recommended", "E rekomanduar")}</span> : null}
                        {game.source === "therapist" ? <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">{t("Therapist", "Terapist")}</span> : null}
                      </div>
                    </div>
                    <p className="text-xs font-bold leading-tight text-foreground">{game.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">{game.estimatedMinutes} min - {game.difficulty}</p>
                    {isMastered ? <p className="mt-1 text-[10px] text-muted-foreground">{t("Previously completed", "E përfunduar më parë")}</p> : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 p-6 text-center" role="status">
              <p className="mb-2 font-display text-lg font-bold text-foreground">
                {mode === "shared" && availableGames.length === 0
                  ? t("No shared games available", "Nuk ka lojëra të përbashkëta")
                  : t("No games match these filters", "Nuk ka lojëra që përputhen me filtrat")}
              </p>
              <p className="mb-4 text-sm text-muted-foreground">
                {mode === "shared" && availableGames.length === 0
                  ? t("Switch to Solo to browse independent activities.", "Kalo në Solo për t'i parë aktivitetet individuale.")
                  : t("Try another category or browse all games.", "Provo një kategori tjetër ose shiko të gjitha lojërat.")}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {mode === "shared" && availableGames.length === 0 ? (
                  <button type="button" onClick={() => setMode("single")} className="touch-target rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                    {t("Switch to Solo", "Kalo në Solo")}
                  </button>
                ) : null}
                {filterCategory !== "all" ? (
                  <button type="button" onClick={() => setFilterCategory("all")} className="touch-target rounded-xl bg-muted px-4 py-2 text-sm font-semibold text-foreground">
                    {t("Clear category", "Pastro kategorinë")}
                  </button>
                ) : null}
                {catalogPathway !== "all" ? (
                  <button type="button" onClick={() => { setCatalogPathway("all"); setFilterCategory("all"); }} className="touch-target rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                    {t("Show all games", "Shfaq të gjitha lojërat")}
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
