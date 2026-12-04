import { useState, type FormEvent } from "react";
import PasswordInput from "@/components/ui/PasswordInput";
import { useApp } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/productionApi";
import SignInCard from "./SignInCard";

interface Props { restoreError?: boolean; onRetryRestore?: () => void; }

export default function TherapistSignIn({ restoreError = false, onRetryRestore }: Props) {
  const { signInTherapist } = useApp();
  const { lang } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showForgot, setShowForgot] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const sq = lang === "sq";
  const copy = sq
    ? { title: "Hyrja e terapistit", description: "Qasje e sigurt në klinikë për detyra, miratime, raporte dhe historik.", email: "Email-i i klinikës", password: "Fjalëkalimi", submit: "Hyr", back: "Kthehu", restoreError: "Nuk mundëm ta rikthenim sesionin e mëparshëm. Mund të provosh të hysh përsëri.", failed: "Nuk mundëm të të identifikojmë. Kontrollo email-in dhe fjalëkalimin.", unavailable: "Nuk mund të lidhemi me serverin. Kontrollo lidhjen dhe provo përsëri.", retry: "Nuk mundëm të të identifikojmë tani. Provo përsëri.", forgot: "Ke harruar fjalëkalimin?", resetHelp: "Nëse kjo adresë i përket një llogarie terapisti, do të dërgohet një lidhje për rivendosje.", sendReset: "Dërgo lidhjen", queued: "Nëse llogaria ekziston, udhëzimet do të dërgohen.", resetFailed: "Nuk mundëm ta dërgojmë kërkesën. Provo përsëri.", server: "Serveri nuk është i qasshëm.", retryRestore: "Provo përsëri rikthimin e sesionit" }
    : { title: "Therapist Sign In", description: "Secure clinic access for assignments, approvals, reports, and audit history.", email: "Clinic email", password: "Password", submit: "Sign In", back: "Back", restoreError: "We couldn't restore your previous session. You can try signing in again.", failed: "We couldn't sign you in. Check the clinic email and password.", unavailable: "Can't reach the clinic server. Check your connection and try again.", retry: "We couldn't sign you in right now. Please try again.", forgot: "Forgot password?", resetHelp: "A reset link will be sent if this is a therapist account with that email.", sendReset: "Send reset link", queued: "If the account exists, reset instructions will be sent.", resetFailed: "We couldn't send the request. Please try again.", server: "The server is unavailable.", retryRestore: "Retry session restoration" };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const authenticated = await signInTherapist(email, password);
      if (!authenticated) { setError(copy.failed); return; }
      setError("");
    } catch (err) {
      setError(err instanceof ApiError && err.code === "network" ? copy.unavailable : copy.retry);
    }
  };

  return (
    <div>
      <SignInCard title={copy.title} description={copy.description} submitLabel={copy.submit} backLabel={copy.back} restoreErrorText={copy.restoreError} error={error} restoreError={restoreError} onSubmit={submit}>
        <div className="space-y-2">
          <label htmlFor="therapist-email" className="block text-sm font-semibold text-foreground">{copy.email}</label>
          <input id="therapist-email" type="email" required value={email} onChange={event => { setEmail(event.target.value); setError(""); }} autoComplete="email" className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </div>
        <div className="space-y-2">
          <label htmlFor="therapist-password" className="block text-sm font-semibold text-foreground">{copy.password}</label>
          <PasswordInput id="therapist-password" value={password} onChange={event => { setPassword(event.target.value); setError(""); }} autoComplete="current-password" className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </div>
        <div className="text-center">
          <button type="button" onClick={() => { setShowForgot(value => !value); setForgotMessage(""); }} className="text-sm text-muted-foreground underline hover:text-foreground">{copy.forgot}</button>
          {showForgot ? <div className="mt-3 space-y-2">
            <p className="text-xs text-muted-foreground">{copy.resetHelp}</p>
            <button type="button" disabled={!email.trim()} onClick={async () => {
              setForgotMessage("");
              try {
                const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/security/reset-request`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
                const body = await response.json().catch(() => ({}));
                setForgotMessage(body.message || (response.ok ? copy.queued : copy.resetFailed));
              } catch { setForgotMessage(copy.server); }
            }} className="touch-target w-full rounded-xl bg-secondary px-4 py-2 font-semibold text-secondary-foreground disabled:opacity-50">{copy.sendReset}</button>
            {forgotMessage ? <p role="status" className="text-sm text-muted-foreground">{forgotMessage}</p> : null}
          </div> : null}
        </div>
      </SignInCard>
      {restoreError && onRetryRestore ? <div className="mx-auto -mt-24 max-w-md px-6"><button type="button" onClick={onRetryRestore} className="w-full text-sm text-muted-foreground underline">{copy.retryRestore}</button></div> : null}
    </div>
  );
}
