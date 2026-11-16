import PasswordInput from "@/components/ui/PasswordInput";
import { useState } from "react";
import { motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/productionApi";
import CaseloadOverview from "./CaseloadOverview";
import ChildList from "./ChildList";
import AssignHomework from "./AssignHomework";
import HomeworkReview from "./HomeworkReview";
import ClinicSession from "./ClinicSession";
import GameAuthoring from "./GameAuthoring";

type Tab = "children" | "sessions" | "progress";
type SessionView = "homework" | "clinic" | "history" | "games";

const tabs: { key: Tab; label: string; labelSq: string }[] = [
  { key: "children", label: "Children", labelSq: "Fëmijët" },
  { key: "sessions", label: "Sessions", labelSq: "Seancat" },
  { key: "progress", label: "Progress", labelSq: "Progresi" },
];

export default function TherapistDashboard() {
  const {
    setRole,
    session,
    signInTherapist,
    signOut,
    sessionRestoreStatus,
    retrySessionRestore,
  } = useApp();

  const navigate = useNavigate();
  const { lang } = useLanguage();
  const copy = lang === "sq" ? { restoring: "Po rikthehet sesioni yt", wait: "Prit derisa të rilidhemi me panelin e terapistit.", restoreFailed: "Sesioni nuk u rikthye", tryAgain: "Provo përsëri", entry: "Kthehu te hyrja", back: "Mbrapa", signIn: "Hyrja e terapistit", signInHelp: "Qasje e sigurt në klinikë për caktimin e aktiviteteve, miratimet, raportet dhe historikun e veprimeve.", email: "Email-i i klinikës", password: "Fjalëkalimi", signInButton: "Hyr", forgot: "E ke harruar fjalëkalimin?", resetHelp: "Nëse kjo adresë i përket një llogarie të terapistit, do të dërgohet një lidhje për rivendosje.", sendReset: "Dërgo lidhjen", clinic: "Klinika", dashboard: "Paneli i terapistit", signedIn: "Hyrë si", signOut: "Dil", sections: "Seksionet e panelit", restoreConnectionHelp: "Nuk mundëm të lidhemi me serverin e klinikës. Sesioni mund të jetë ende aktiv. Kontrollo lidhjen dhe provo përsëri.", signInFailed: "Nuk mundëm të të identifikojmë. Kontrollo email-in dhe fjalëkalimin e klinikës.", serverUnavailable: "Nuk mund të lidhemi me serverin e klinikës. Kontrollo lidhjen dhe provo përsëri.", signInRetry: "Nuk mundëm të të identifikojmë tani. Provo përsëri.", resetQueued: "Nëse llogaria ekziston, email-i për rivendosje është dërguar.", resetFailed: "Kërkesa dështoi.", serverUnavailableShort: "Nuk mund të lidhemi me serverin e klinikës." } : { restoring: "Restoring your session", wait: "Please wait while we reconnect you to your therapist dashboard.", restoreFailed: "Couldn’t restore your session", tryAgain: "Try Again", entry: "Back to Entry", back: "Back", signIn: "Therapist Sign In", signInHelp: "Secure clinic access for assignments, approvals, reports, and audit history.", email: "Clinic email", password: "Password", signInButton: "Sign In", forgot: "Forgot password?", resetHelp: "A reset link will be sent if this is a therapist account with that email.", sendReset: "Send reset link", clinic: "Clinic", dashboard: "Therapist Dashboard", signedIn: "Signed in as", signOut: "Sign Out", sections: "Therapist dashboard sections", restoreConnectionHelp: "We couldn’t connect to the clinic server. Your session may still be valid. Check your connection and try again.", signInFailed: "We couldn’t sign you in. Check the clinic email and password.", serverUnavailable: "Can’t reach the clinic server. Check your connection and try again.", signInRetry: "We couldn’t sign you in right now. Please try again.", resetQueued: "If that account exists, a reset email has been queued.", resetFailed: "Request failed.", serverUnavailableShort: "Can’t reach the clinic server." };
  const [tab, setTab] = useState<Tab>("children");
  const [sessionView, setSessionView] = useState<SessionView>("history");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showForgot, setShowForgot] = useState(false);
  const [forgotMsg, setForgotMsg] = useState("");

  // Do not show the sign-in form while an existing session is being restored.
  if (
    session?.role !== "therapist" &&
    sessionRestoreStatus === "restoring"
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg">
          <h1 className="mb-3 font-display text-2xl font-bold text-foreground">
            Restoring your session
          </h1>
          <p className="text-sm text-muted-foreground">
            {copy.wait}
          </p>
        </div>
      </div>
    );
  }

  // A temporary connection failure should not look like a signed-out session.
  if (
    session?.role !== "therapist" &&
    sessionRestoreStatus === "error"
  ) {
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
            Try Again
          </button>
          <button
            type="button"
            onClick={() => {
              setRole("none");
              navigate("/enter");
            }}
            className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground"
          >
            Back to Entry
          </button>
        </div>
      </div>
    );
  }

  if (session?.role !== "therapist") {
    return (
      <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-white/35 bg-card/82 p-6 shadow-[0_24px_70px_rgba(21,31,56,0.16)] backdrop-blur-xl sm:p-8"
          >
            <button
              onClick={() => {
                setRole("none");
                navigate("/enter");
              }}
              className="touch-target -ml-2 mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground"
            >
              ← {copy.back}
            </button>

            <div className="mb-8 text-center">
              <h1 className="mb-2 font-display text-3xl font-extrabold text-foreground">
                {copy.signIn}
              </h1>
              <p className="text-sm text-muted-foreground sm:text-base">
                {copy.signInHelp}
              </p>
            </div>

            <form
              className="space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();

                try {
                  const authenticated = await signInTherapist(email, password);

                  if (!authenticated) {
                    setError(
                      copy.signInFailed
                    );
                    return;
                  }

                  setError("");
                } catch (err) {
                  setError(
                    err instanceof ApiError && err.code === "network"
                      ? copy.serverUnavailable
                      : copy.signInRetry
                  );
                }
              }}
            >
              <div className="space-y-2">
                <label
                  htmlFor="therapist-email"
                  className="block text-sm font-semibold text-foreground"
                >
                  {copy.email}
                </label>
                <input
                  id="therapist-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError("");
                  }}
                  autoComplete="email"
                  className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="therapist-password"
                  className="block text-sm font-semibold text-foreground"
                >
                  {copy.password}
                </label>
                <PasswordInput
                  id="therapist-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError("");
                  }}
                  autoComplete="current-password"
                  className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : null}

              <button
                type="submit"
                className="touch-target w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-[0_16px_40px_rgba(77,170,206,0.28)] transition hover:brightness-105"
              >
                {copy.signInButton}
              </button>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgot((current) => !current);
                    setForgotMsg("");
                  }}
                  className="text-sm text-muted-foreground underline hover:text-foreground"
                >
                  {copy.forgot}
                </button>
                {showForgot ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-muted-foreground">{copy.resetHelp}</p>
                    <button
                      type="button"
                      disabled={!email.trim()}
                      onClick={async () => {
                        setForgotMsg("");
                        try {
                          const API = import.meta.env.VITE_API_URL || "";
                          const response = await fetch(`${API}/api/security/reset-request`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ email }),
                          });
                          const body = await response.json().catch(() => ({}));
                          setForgotMsg(body.message || (response.ok ? copy.resetQueued : copy.resetFailed));
                        } catch {
                          setForgotMsg(copy.serverUnavailableShort);
                        }
                      }}
                      className="touch-target w-full rounded-xl bg-secondary px-4 py-2 font-semibold text-secondary-foreground disabled:opacity-50"
                    >
                      {copy.sendReset}
                    </button>
                    {forgotMsg ? <p role="status" className="text-sm text-muted-foreground">{forgotMsg}</p> : null}
                  </div>
                ) : null}
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="flex flex-col gap-3 border-b border-border bg-card/85 px-4 py-3 pr-24 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4 sm:pr-28">
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 text-2xl">{copy.clinic}</span>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold text-foreground sm:text-xl">
              {copy.dashboard}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {copy.signedIn} {session.displayName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await signOut();
            navigate("/enter");
          }}
          className="touch-target inline-flex self-start items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-bold text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:self-auto"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {copy.signOut}
        </button>
      </header>

      <nav
        aria-label={copy.sections}
        className="flex gap-1 overflow-x-auto border-b border-border px-3 pt-3 sm:px-6 sm:pt-4"
      >
        {tabs.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setTab(entry.key)}
            aria-current={tab === entry.key ? "page" : undefined}
            className={`touch-target shrink-0 whitespace-nowrap rounded-t-xl px-4 py-3 font-display text-sm font-semibold transition-colors sm:px-6 ${
              tab === entry.key
                ? "border border-b-0 border-border bg-card text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {lang === "sq" ? entry.labelSq : entry.label}
          </button>
        ))}
      </nav>

      {tab === "sessions" ? (
        <nav aria-label={lang === "sq" ? "Lloji i seancës" : "Session tools"} className="flex flex-wrap gap-2 px-4 pt-4 sm:px-6">
          {([
            ["history", lang === "sq" ? "Historiku" : "History"],
            ["homework", lang === "sq" ? "Planifiko" : "Plan session"],
            ["clinic", lang === "sq" ? "Seancë në klinikë" : "Clinic session"],
            ["games", lang === "sq" ? "Biblioteka e lojërave" : "Game library"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSessionView(key)}
              aria-pressed={sessionView === key}
              className={`touch-target rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                sessionView === key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      ) : null}

      <motion.div
        key={tab === "sessions" ? `sessions-${sessionView}` : tab}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mx-3 mb-6 mt-3 min-w-0 rounded-xl border border-border bg-card/88 p-3 backdrop-blur-md sm:mx-6 sm:p-6"
      >
        {tab === "children" && <ChildList />}
        {tab === "sessions" && sessionView === "history" && <HomeworkReview />}
        {tab === "sessions" && sessionView === "homework" && <AssignHomework />}
        {tab === "sessions" && sessionView === "clinic" && <ClinicSession />}
        {tab === "sessions" && sessionView === "games" && <GameAuthoring />}
        {tab === "progress" && <CaseloadOverview />}
      </motion.div>
    </div>
  );
}
