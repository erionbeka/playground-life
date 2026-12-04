import PasswordInput from "@/components/ui/PasswordInput";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/productionApi";
import { getCatalogGameById, useCatalog } from "@/lib/customCatalog";
import GamePlayer from "../game/GamePlayer";
import { getPersonalizationSummary } from "@/lib/personalization";
import { formatAppDate } from "@/lib/dateTime";

export default function ParentDashboard() {
  const { setRole, children, assignments, selectedChildId, setSelectedChildId, currentAssignment, setCurrentAssignment, signInFamily, signOut, session, sessionRestoreStatus, retrySessionRestore } = useApp();
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const copy = lang === "sq" ? {
    restoring: "Po rikthehet sesioni i familjes", wait: "Prit pak derisa të rilidhemi me aktivitetet e fëmijës.", restoreFailed: "Sesioni i familjes nuk u rikthye", tryAgain: "Provo përsëri", entry: "Kthehu te hyrja", back: "Mbrapa", signIn: "Hyrja e familjes", signInHelp: "Shkruaje numrin e telefonit dhe fjalëkalimin për t’i hapur aktivitetet e fëmijës.", phone: "Numri i telefonit", phonePlaceholder: "Numri yt i telefonit", password: "Fjalëkalimi", passwordPlaceholder: "Shkruaje fjalëkalimin", signInButton: "Hyr", activities: "Aktivitetet", signedInAs: "Hyrë si", family: "Familja", exit: "Dil", journey: "Rruga e personalizuar", chosenBecause: "Ky plan u zgjodh sepse", todaySession: "Seanca e sotme", classwork: "Seancë në klinikë", homework: "Seancë në shtëpi", withFamily: "me familjen", solo: "vetëm", due: "Afati", startWith: "Fillo me", readyReview: "Kjo seancë është gati për shqyrtim", calm: "Mbajeni seancën të qetë dhe inkurajuese.", startToday: "Fillo seancën e sotme", sessionComplete: "Seanca përfundoi", today: "Sot", allToDo: "Të gjitha aktivitetet", completed: "Të përfunduara", toDo: "Për t’u bërë", support: "Niveli i mbështetjes", assignedTo: "Caktuar për", done: "U krye", play: "Luaj", allDone: "Kaq për sot!", noPending: "Nuk ka aktivitete të tjera për t’u përfunduar. Të lumtë!", noActivities: "Ende nuk ka aktivitete të caktuara.", noActivitiesHelp: "Kur terapisti të caktojë aktivitete, ato do të shfaqen këtu.", noCompleted: "Ende nuk ka aktivitete të përfunduara.", fromTherapist: "Nga terapisti", week: "Plani i javës", adultSupport: "Mbështetja nga i rrituri", sessionTarget: "Kohëzgjatja e seancës", nextStep: "Hapi i ardhshëm", helpThisWeek: "Si të ndihmoni këtë javë", successLooks: "Si duket suksesi", restoreConnectionHelp: "Nuk u lidhëm me serverin e klinikës. Sesioni mund të jetë ende aktiv. Kontrollo lidhjen dhe provo përsëri.", signInFailed: "Nuk mundëm të të identifikojmë. Kontrollo numrin e telefonit dhe fjalëkalimin dhe provo përsëri.", serverUnavailable: "Nuk mund të lidhemi me serverin e klinikës. Kontrollo lidhjen dhe provo përsëri.", signInRetry: "Nuk mundëm të të identifikojmë tani. Provo përsëri.", noLinkedChild: "Ky llogari familjare nuk ka fëmijë të lidhur. Kontakto klinikën.", completedLabel: "Të përfunduara", keepPlaying: "Vazhdo lojën", leaveNow: "Dil tani"
  } : {
    restoring: "Restoring your family session", wait: "Please wait while we reconnect you to your child’s activities.", restoreFailed: "Couldn’t restore your family session", tryAgain: "Try Again", entry: "Back to Entry", back: "Back", signIn: "Family Sign In", signInHelp: "Sign in with your phone number and password to open your child’s activities.", phone: "Phone number", phonePlaceholder: "Your phone number", password: "Password", passwordPlaceholder: "Enter password", signInButton: "Sign In", activities: "Activities", signedInAs: "Signed in as", family: "Family", exit: "Exit", journey: "Personalized Journey", chosenBecause: "This plan was chosen because", todaySession: "Today's Session", classwork: "Classwork session", homework: "Homework session", withFamily: "with family", solo: "solo", due: "Due", startWith: "Start with", readyReview: "This session is ready to review", calm: "Keep the session calm and encouraging.", startToday: "Start today’s session", sessionComplete: "Session complete", today: "Today", allToDo: "All To Do", completed: "Completed", toDo: "To Do", support: "Support level", assignedTo: "Assigned to", done: "Done", play: "Play", allDone: "All Done!", noPending: "No homework pending. Great job!", noActivities: "No activities assigned yet.", noActivitiesHelp: "Activities will appear here when your therapist assigns them.", noCompleted: "No completed activities yet.", fromTherapist: "From therapist", week: "Week", adultSupport: "Adult support", sessionTarget: "Session target", nextStep: "Next step", helpThisWeek: "How to help this week", successLooks: "What success looks like", restoreConnectionHelp: "We couldn’t connect to the clinic server. Your session may still be valid. Check your connection and try again.", signInFailed: "We couldn’t sign you in. Check the phone number and password and try again.", serverUnavailable: "Can’t reach the clinic server. Check your connection and try again.", signInRetry: "We couldn’t sign you in right now. Please try again.", noLinkedChild: "No child is linked to this family account. Please contact the clinic.", completedLabel: "Completed", keepPlaying: "Keep playing", leaveNow: "Leave now"
  };
  const catalog = useCatalog();
  const [playingGameId, setPlayingGameId] = useState<string | null>(null);
  const [signedInFamilyMemberId, setSignedInFamilyMemberId] = useState<string | null>(null);
  const [familyView, setFamilyView] = useState<"today" | "all" | "completed">("today");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [signInError, setSignInError] = useState("");

  const child = useMemo(
    () => children.find((candidate) => candidate.id === selectedChildId),
    [children, selectedChildId]
  );

  const signedInFamilyMember = useMemo(
    () => child?.familyMembers.find((familyMember) => familyMember.id === (signedInFamilyMemberId || session?.familyMemberId)) || null,
    [child, session?.familyMemberId, signedInFamilyMemberId]
  );

  const childAssignments = useMemo(
    () => assignments.filter((assignment) => assignment.childId === selectedChildId),
    [assignments, selectedChildId]
  );

  const pendingAssignments = useMemo(
    () => childAssignments.filter((assignment) => assignment.status !== "completed"),
    [childAssignments]
  );

  const completedAssignments = useMemo(
    () => childAssignments.filter((assignment) => assignment.status === "completed"),
    [childAssignments]
  );
  const nextAssignment = useMemo(
    () =>
      [...pendingAssignments].sort((left, right) => {
        const dateCompare = left.dueDate.localeCompare(right.dueDate);
        if (dateCompare !== 0) return dateCompare;
        return left.createdAt.localeCompare(right.createdAt);
      })[0] || null,
    [pendingAssignments]
  );

  const childPersonalization = useMemo(
    () => (child?.notes ? `${child.name} ${child.notes.toLowerCase()}` : null),
    [child]
  );
  const personalizationSummary = useMemo(
    () => (child ? getPersonalizationSummary(child, assignments) : null),
    [assignments, child]
  );
  const nextGameId = useMemo(
    () => nextAssignment?.gameIds.find((gameId) => !nextAssignment.completedGames.includes(gameId)) || null,
    [nextAssignment]
  );

  const resetFamilySession = () => {
    setSelectedChildId(null);
    setCurrentAssignment(null);
    setSignedInFamilyMemberId(null);
    setPhoneNumber("");
    setPassword("");
    setSignInError("");
  };

  if (sessionRestoreStatus === "restoring" && !selectedChildId) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg">
          <h1 className="mb-3 font-display text-2xl font-bold text-foreground">
            {copy.restoring}
          </h1>
          <p className="text-sm text-muted-foreground">
            {copy.wait}
          </p>
        </div>
      </div>
    );
  }

  if (sessionRestoreStatus === "error" && !selectedChildId) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg">
          <h1 className="mb-3 font-display text-2xl font-bold text-foreground">
            {copy.restoreFailed}
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            {copy.restoreConnectionHelp}
          </p>
          <button
            type="button"
            onClick={retrySessionRestore}
            className="touch-target w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:brightness-105"
          >
            {copy.tryAgain}
          </button>
          <button
            type="button"
            onClick={() => {
              setRole("none");
              navigate("/enter");
            }}
            className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground"
          >
            {copy.entry}
          </button>
        </div>
      </div>
    );
  }

  if (!selectedChildId) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-white/35 bg-card/82 p-6 shadow-[0_24px_70px_rgba(21,31,56,0.16)] backdrop-blur-xl sm:p-8"
          >
            <button
              onClick={() => { setRole("none"); navigate("/enter"); }}
              className="touch-target -ml-2 mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground"
            >
              ← {copy.back}
            </button>
            <div className="mb-8 text-center">
              <h1 className="mb-2 font-display text-3xl font-extrabold text-foreground">{copy.signIn}</h1>
              <p className="text-sm text-muted-foreground sm:text-base">{copy.signInHelp}</p>
            </div>

            <form
              className="space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();

                const normalizedPhoneNumber = phoneNumber.replace(/\D/g, "");
                try {
                  const match = await signInFamily(normalizedPhoneNumber, password);

                  if (!match) {
                    setSignInError(copy.signInFailed);
                    return;
                  }
                  if (!match.childId) {
                    setSignInError(copy.noLinkedChild);
                    return;
                  }

                  setSignInError("");
                  setSignedInFamilyMemberId(match.familyMemberId);
                  setSelectedChildId(match.childId);
                } catch (err) {
                  setSignInError(
                    err instanceof ApiError && err.code === "network"
                      ? copy.serverUnavailable
                      : copy.signInRetry
                  );
                }
              }}
            >
              <div className="space-y-2">
                <label htmlFor="phone-number" className="block text-sm font-semibold text-foreground">
                  {copy.phone}
                </label>
                <input
                  id="phone-number"
                  value={phoneNumber}
                  onChange={(event) => {
                    setPhoneNumber(event.target.value);
                    if (signInError) setSignInError("");
                  }}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={copy.phonePlaceholder}
                  className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="family-password" className="block text-sm font-semibold text-foreground">
                  {copy.password}
                </label>
                <PasswordInput
                  id="family-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (signInError) setSignInError("");
                  }}
                  autoComplete="current-password"
                  placeholder={copy.passwordPlaceholder}
                  className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {signInError ? <p className="text-sm text-destructive">{signInError}</p> : null}

              <button
                type="submit"
                className="touch-target w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-[0_16px_40px_rgba(77,170,206,0.28)] transition hover:brightness-105"
              >
                {copy.signInButton}
              </button>
            </form>
          </motion.div>
        </div>
      </div>
    );
  }

  if (playingGameId && currentAssignment) {
    return (
      <GamePlayer
        gameId={playingGameId}
        assignment={currentAssignment}
        onComplete={() => {
          setPlayingGameId(null);
          setCurrentAssignment(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-card/85 px-4 py-4 pr-24 backdrop-blur-md sm:px-6 sm:pr-28">
        <div className="flex items-center gap-3">
          <button onClick={() => { void signOut(); resetFamilySession(); }} className="touch-target text-sm text-muted-foreground hover:text-foreground">
            {copy.back}
          </button>
          <span className="text-2xl">{child?.avatar}</span>
          <div>
            <h1 className="font-display text-xl font-bold text-foreground">{child?.name} · {copy.activities}</h1>
            {signedInFamilyMember ? (
              <p className="text-xs text-muted-foreground">
                {copy.signedInAs} {signedInFamilyMember.avatar} {signedInFamilyMember.name}
              </p>
            ) : child?.familyMembers && child.familyMembers.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {copy.family}: {child.familyMembers.map((familyMember) => `${familyMember.avatar} ${familyMember.name}`).join(" - ")}
              </p>
            ) : null}
          </div>
        </div>

        <button
          onClick={() => {
            signOut();
            resetFamilySession();
            navigate("/enter");
          }}
          className="touch-target px-3 text-sm text-muted-foreground hover:text-foreground"
        >
          {copy.exit}
        </button>
      </header>

      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        {personalizationSummary ? (
          <section className="mb-5 rounded-2xl border border-primary/15 bg-primary/5 p-4" aria-label={copy.journey}>
            <p className="text-xs font-semibold text-primary">{copy.journey}</p>
            <p className="mt-1 text-base font-bold capitalize text-foreground">
              {personalizationSummary.progressionStage} · {personalizationSummary.recommendedDifficulty}
            </p>
            <p className="mt-2 text-sm text-foreground">{personalizationSummary.familySummary}</p>
            <details className="mt-3 border-t border-primary/10 pt-2 text-sm">
              <summary className="touch-target cursor-pointer font-semibold text-muted-foreground">
                {lang === "sq" ? "Më shumë rreth planit" : "About this plan"}
              </summary>
              <p className="mt-2 text-xs text-muted-foreground">
                {lang === "sq" ? "Mesatarja e fundit" : "Recent average"}: {personalizationSummary.recentAvgScore || personalizationSummary.avgScore}% · {personalizationSummary.completedGamesCount} {lang === "sq" ? "aktivitete të përfunduara" : "completed activities"}.
              </p>
              {personalizationSummary.nextChallengeCategories.length > 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {lang === "sq" ? "Hapi i ardhshëm" : "Up next"}: {personalizationSummary.nextChallengeCategories.map((category) => category.replace("-", " ")).join(", ")}
                </p>
              ) : null}
              {personalizationSummary.recommendationReasons.length > 0 ? (
                <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                  <p className="font-semibold">{copy.chosenBecause}</p>
                  {personalizationSummary.recommendationReasons.slice(0, 2).map((reason) => (
                    <p key={reason}>• {reason}</p>
                  ))}
                </div>
              ) : null}
            </details>
          </section>
        ) : null}

        {pendingAssignments.length > 0 ? (
          <div className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{copy.todaySession}</p>
            {nextAssignment ? (
              <>
                <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl font-bold text-foreground">
                      {nextAssignment.type === "classwork" ? copy.classwork : copy.homework}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {nextAssignment.gameIds.length} games, {nextAssignment.difficulty}, {nextAssignment.mode === "shared" ? copy.withFamily : copy.solo}
                    </p>
                    {nextAssignment.monthlyPlan ? (
                      <p className="mt-1 text-sm text-foreground">{nextAssignment.monthlyPlan.objective}</p>
                    ) : null}
                  </div>
                  <span className="rounded-full bg-accent/20 px-3 py-1 text-xs font-semibold text-foreground">
                    {copy.due} {formatAppDate(nextAssignment.dueDate, lang)}
                  </span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="rounded-xl bg-muted p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{copy.startWith}</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">
                      {nextGameId ? getCatalogGameById(nextGameId)?.name || nextGameId : copy.readyReview}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {nextAssignment.monthlyPlan?.familyGuidance?.[0] || copy.calm}
                    </p>
                  </div>
                  {nextGameId ? (
                    <button
                      onClick={() => {
                        setCurrentAssignment(nextAssignment);
                        setPlayingGameId(nextGameId);
                      }}
                      className="touch-target rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
                    >
                      Start today&apos;s session
                    </button>
                  ) : (
                    <div className="rounded-xl bg-secondary/15 px-5 py-3 text-sm font-semibold text-foreground">
                      Session complete
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        <div className="mb-6 flex flex-wrap gap-2">
          {([
            ["today", copy.today],
            ["all", copy.allToDo],
            ["completed", copy.completed],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFamilyView(key)}
              aria-pressed={familyView === key}
              className={`touch-target rounded-full px-4 py-2 text-sm font-semibold transition-colors ${familyView === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {familyView !== "completed" && pendingAssignments.length > 0 ? (
          <div className="mb-8">
            <h2 className="mb-4 font-display text-lg font-bold text-foreground">{familyView === "today" ? copy.today : copy.toDo}</h2>
            <div className="space-y-4">
              {(familyView === "today" && nextAssignment ? [nextAssignment] : pendingAssignments).map((assignment) => {
                const progress = assignment.gameIds.length > 0 ? Math.round((assignment.completedGames.length / assignment.gameIds.length) * 100) : 0;
                const assignedFamilyMember = assignment.assignedFamilyMemberId
                  ? child?.familyMembers.find((familyMember) => familyMember.id === assignment.assignedFamilyMemberId)
                  : null;

                return (
                  <motion.div key={assignment.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{copy.due} {formatAppDate(assignment.dueDate, lang)}</p>
                        <p className="text-sm font-semibold text-foreground">
                          {assignment.gameIds.length} games - {assignment.difficulty} - {assignment.mode === "shared" ? "With Family" : "Solo"}
                        </p>
                        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                          {assignment.type}
                        </p>
                        {assignment.supportLevel ? (
                          <p className="mt-1 text-xs text-muted-foreground">{copy.support}: {assignment.supportLevel}</p>
                        ) : null}
                        {assignedFamilyMember ? (
                          <p className="mt-1 text-xs font-semibold text-primary">
                            Assigned to: {assignedFamilyMember.avatar} {assignedFamilyMember.name}
                          </p>
                        ) : null}
                      </div>
                      <span className="rounded-full bg-accent/20 px-2 py-1 text-xs font-semibold text-foreground">{progress}% done</span>
                    </div>

                    <div className="mb-4 h-3 w-full rounded-full bg-muted">
                      <div className="h-3 rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                    </div>

                    {assignment.notes ? (
                      <div className="mb-4 rounded-xl bg-muted p-3">
                        <p className="text-xs text-muted-foreground">{copy.fromTherapist}:</p>
                        <p className="text-sm text-foreground">{assignment.notes}</p>
                      </div>
                    ) : null}

                    {assignment.monthlyPlan ? (
                      <div className="mb-4 rounded-xl border border-primary/15 bg-primary/5 p-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{copy.week} {assignment.monthlyPlan.weekNumber} plan</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">{assignment.monthlyPlan.objective}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{assignment.monthlyPlan.rationale}</p>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                          <p>{copy.support}: {assignment.monthlyPlan.supportLevel}</p>
                          <p>{copy.adultSupport}: {assignment.monthlyPlan.adultSupport}</p>
                          <p>{copy.sessionTarget}: {assignment.monthlyPlan.sessionLengthMinutes} min</p>
                          <p>{copy.nextStep}: {assignment.monthlyPlan.progressionDecision}</p>
                        </div>
                        <div className="mt-3">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{copy.helpThisWeek}</p>
                          <div className="mt-1 space-y-1 text-xs text-foreground">
                            {assignment.monthlyPlan.familyGuidance.map((item) => (
                              <p key={`${assignment.id}-${item}`}>- {item}</p>
                            ))}
                          </div>
                        </div>
                        <div className="mt-3">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{copy.successLooks}</p>
                          <div className="mt-1 space-y-1 text-xs text-foreground">
                            {assignment.monthlyPlan.successMarkers.map((item) => (
                              <p key={`${assignment.id}-success-${item}`}>- {item}</p>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {assignment.gameIds.map((gameId) => {
                        const game = getCatalogGameById(gameId);
                        const done = assignment.completedGames.includes(gameId);

                        return (
                          <button
                            key={gameId}
                            disabled={done}
                            onClick={() => {
                              setCurrentAssignment(assignment);
                              setPlayingGameId(gameId);
                            }}
                            className={`touch-target flex items-center gap-3 rounded-xl border-2 p-3 transition-all ${
                              done ? "bg-secondary/10 border-secondary/30 opacity-60" : "border-border bg-card hover:border-primary hover:shadow-md"
                            }`}
                          >
                            <span className="text-3xl">{game?.emoji || "?"}</span>
                            <div className="flex-1 text-left">
                              <p className="text-sm font-bold text-foreground">{game?.name || gameId}</p>
                              <p className="text-xs text-muted-foreground">{game?.estimatedMinutes || 5} min</p>
                              {done && childPersonalization ? <p className="mt-1 text-xs italic text-muted-foreground">{childPersonalization}</p> : null}
                            </div>
                            {done ? <span className="text-sm font-bold text-secondary">{copy.done}</span> : <span className="text-sm font-bold text-primary">{copy.play}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="py-12 text-center">
            {childAssignments.length > 0 ? <div className="mb-4 text-5xl" aria-hidden="true">✓</div> : null}
            <h2 className="mb-2 font-display text-2xl font-bold text-foreground">
              {childAssignments.length > 0 ? copy.allDone : copy.noActivities}
            </h2>
            <p className="text-muted-foreground">
              {childAssignments.length > 0 ? copy.noPending : copy.noActivitiesHelp}
            </p>
          </div>
        )}

        {familyView === "completed" && completedAssignments.length > 0 ? (
          <div>
            <h2 className="mb-4 font-display text-lg font-bold text-foreground">{copy.completedLabel}</h2>
            <div className="space-y-3">
              {completedAssignments.map((assignment) => (
                <div key={assignment.id} className="rounded-xl border border-secondary/20 bg-secondary/10 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                      {assignment.gameIds.map((gameId) => {
                        const game = getCatalogGameById(gameId);
                        return (
                          <span key={gameId} className="rounded-full bg-secondary/20 px-2 py-1 text-xs text-foreground">
                            {game?.emoji} {game?.name}
                          </span>
                        );
                      })}
                    </div>
                    <span className="text-xs text-muted-foreground">{copy.completedLabel}</span>
                  </div>
                  {childPersonalization ? <p className="mt-3 text-sm italic text-muted-foreground">{childPersonalization}</p> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {familyView === "completed" && completedAssignments.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{copy.noCompleted}</p>
        ) : null}
      </div>
    </div>
  );
}
