import { useState } from "react";
import PasswordInput from "@/components/ui/PasswordInput";
import { useApp } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { ApiError } from "@/lib/productionApi";
import SignInCard from "./SignInCard";

interface Props { restoreError?: boolean; onRetryRestore?: () => void; }

export default function FamilySignIn({ restoreError = false, onRetryRestore }: Props) {
  const { signInFamily, setSelectedChildId } = useApp();
  const { lang } = useLanguage();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const sq = lang === "sq";
  const copy = sq
    ? { title: "Hyrja e familjarit", description: "Hyr për të parë aktivitetet e caktuara për fëmijën.", phone: "Numri i telefonit", password: "Fjalëkalimi", placeholder: "Shkruaj numrin e telefonit", passwordPlaceholder: "Shkruaj fjalëkalimin", submit: "Hyr", failed: "Nuk mundëm të të identifikojmë. Kontrollo numrin dhe fjalëkalimin.", noChild: "Kjo llogari nuk ka ende një fëmijë të lidhur.", unavailable: "Nuk mund të lidhemi me serverin. Kontrollo lidhjen dhe provo përsëri.", retry: "Nuk mundëm të hyjmë tani. Provo përsëri." }
    : { title: "Family Sign In", description: "Sign in to see the activities assigned for your child.", phone: "Phone number", password: "Password", placeholder: "Enter your phone number", passwordPlaceholder: "Enter your password", submit: "Sign In", failed: "We couldn't sign you in. Check the phone number and password.", noChild: "This account does not have a linked child yet.", unavailable: "Can't reach the clinic server. Check your connection and try again.", retry: "We couldn't sign you in right now. Please try again." };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await signInFamily(phone.replace(/\D/g, ""), password);
      if (!result) { setError(copy.failed); return; }
      if (!result.childId) { setError(copy.noChild); return; }
      setSelectedChildId(result.childId);
      setError("");
    } catch (err) {
      setError(err instanceof ApiError && err.code === "network" ? copy.unavailable : copy.retry);
    }
  };

  return (
    <div>
      <SignInCard title={copy.title} description={copy.description} submitLabel={copy.submit} error={error} restoreError={restoreError} onSubmit={submit}>
        <div className="space-y-2">
          <label htmlFor="family-phone" className="block text-sm font-semibold text-foreground">{copy.phone}</label>
          <input id="family-phone" required value={phone} onChange={event => { setPhone(event.target.value); setError(""); }} inputMode="tel" autoComplete="tel" placeholder={copy.placeholder} className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </div>
        <div className="space-y-2">
          <label htmlFor="family-password" className="block text-sm font-semibold text-foreground">{copy.password}</label>
          <PasswordInput id="family-password" value={password} onChange={event => { setPassword(event.target.value); setError(""); }} autoComplete="current-password" placeholder={copy.passwordPlaceholder} className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20" />
        </div>
      </SignInCard>
      {restoreError && onRetryRestore ? <div className="mx-auto -mt-24 max-w-md px-6"><button type="button" onClick={onRetryRestore} className="w-full text-sm text-muted-foreground underline">{sq ? "Provo përsëri rikthimin e sesionit" : "Retry session restoration"}</button></div> : null}
    </div>
  );
}
