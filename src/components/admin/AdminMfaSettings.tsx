import { useEffect, useState } from "react";
import { productionApi } from "@/lib/productionApi";

interface AdminMfaSettingsProps {
  lang: "en" | "sq";
}

interface MfaSetup {
  secret: string;
  uri: string;
  backupCodes: string[];
}

export function AdminMfaSettings({ lang }: AdminMfaSettingsProps) {
  const sq = lang === "sq";
  const copy = sq ? {
    title: "Autentifikimi me dy hapa",
    enabled: "MFA eshte aktiv",
    disabled: "MFA nuk eshte aktiv",
    remaining: "Kode rezervë te mbetura",
    setup: "Konfiguro MFA",
    setupHelp: "Shto kete llogari ne aplikacionin e autentifikimit duke perdorur celesin manual ose URI-ne.",
    secret: "Celesi sekret",
    uri: "URI per autentifikim",
    backup: "Ruaji keto 10 kode rezervë. Shfaqen vetem nje here.",
    confirm: "Kodi 6-shifror",
    enable: "Aktivizo MFA",
    password: "Fjalekalimi aktual",
    disable: "Caktivizo MFA",
    regenerate: "Gjenero kode te reja rezervë",
    saveCodes: "Ruaji kodet rezervë para se te largohesh nga kjo faqe.",
    loading: "Duke ngarkuar statusin...",
    success: "Ndryshimet u ruajten.",
    invalid: "Verifikimi deshtoi. Kontrollo fjalekalimin dhe kodin.",
    unavailable: "Nuk mund te ngarkohet statusi i MFA.",
  } : {
    title: "Two-factor authentication",
    enabled: "MFA is enabled",
    disabled: "MFA is not enabled",
    remaining: "Backup codes remaining",
    setup: "Set up MFA",
    setupHelp: "Add this account to your authenticator app using the manual secret or the otpauth URI.",
    secret: "Secret key",
    uri: "Authenticator URI",
    backup: "Save these 10 backup codes. They are shown only once.",
    confirm: "Six-digit code",
    enable: "Enable MFA",
    password: "Current password",
    disable: "Disable MFA",
    regenerate: "Generate new backup codes",
    saveCodes: "Save your backup codes before leaving this page.",
    loading: "Loading status...",
    success: "Your changes were saved.",
    invalid: "Verification failed. Check your password and code.",
    unavailable: "Unable to load MFA status.",
  };

  const [status, setStatus] = useState<{ enabled: boolean; backupCodesRemaining: number } | null>(null);
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [shownCodes, setShownCodes] = useState<string[] | null>(null);
  const [enableCode, setEnableCode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refreshStatus = async () => {
    const next = await productionApi.getAdminMfaStatus();
    setStatus(next);
  };

  useEffect(() => {
    let active = true;
    productionApi.getAdminMfaStatus()
      .then((next) => { if (active) setStatus(next); })
      .catch(() => { if (active) setError(copy.unavailable); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [copy.unavailable]);

  const beginSetup = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await productionApi.setupAdminMfa();
      setSetup(result);
      setShownCodes(result.backupCodes);
    } catch {
      setError(copy.invalid);
    } finally {
      setBusy(false);
    }
  };

  const enable = async () => {
    setBusy(true);
    setError("");
    try {
      await productionApi.enableAdminMfa(enableCode);
      setSetup(null);
      setShownCodes(null);
      setEnableCode("");
      await refreshStatus();
      setMessage(copy.success);
    } catch {
      setError(copy.invalid);
    } finally {
      setBusy(false);
    }
  };

  const regenerate = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await productionApi.regenerateAdminMfaBackupCodes(currentPassword, verificationCode);
      setShownCodes(result.backupCodes);
      setCurrentPassword("");
      setVerificationCode("");
      await refreshStatus();
      setMessage(copy.success);
    } catch {
      setError(copy.invalid);
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await productionApi.disableAdminMfa(currentPassword, verificationCode);
      setSetup(null);
      setShownCodes(null);
      setCurrentPassword("");
      setVerificationCode("");
      await refreshStatus();
      setMessage(copy.success);
    } catch {
      setError(copy.invalid);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-bold text-foreground">{copy.title}</h3>
        {status ? (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.enabled ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
            {status.enabled ? copy.enabled : copy.disabled}
          </span>
        ) : null}
      </div>

      {loading ? <p className="text-sm text-muted-foreground">{copy.loading}</p> : null}
      {status?.enabled ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{copy.remaining}: {status.backupCodesRemaining}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              placeholder={copy.password}
              className="min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
            <input
              value={verificationCode}
              onChange={(event) => setVerificationCode(event.target.value.replace(/\\D/g, "").slice(0, 6))}
              placeholder={copy.confirm}
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              className="min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !currentPassword || verificationCode.length < 6} onClick={regenerate} className="touch-target rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground disabled:opacity-50">
              {copy.regenerate}
            </button>
            <button type="button" disabled={busy || !currentPassword || verificationCode.length < 6} onClick={disable} className="touch-target rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-50">
              {copy.disable}
            </button>
          </div>
        </div>
      ) : null}

      {!loading && status && !status.enabled && !setup ? (
        <div className="space-y-2">
          <button type="button" disabled={busy} onClick={beginSetup} className="touch-target rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {copy.setup}
          </button>
        </div>
      ) : null}

      {setup ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-muted-foreground">{copy.setupHelp}</p>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">{copy.secret}</p>
            <code className="block break-all rounded-lg bg-muted p-3 text-sm">{setup.secret}</code>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">{copy.uri}</p>
            <code className="block break-all rounded-lg bg-muted p-3 text-xs">{setup.uri}</code>
          </div>
          {shownCodes ? (
            <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <p className="text-sm font-semibold text-foreground">{copy.backup}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {shownCodes.map((code) => <code key={code} className="rounded bg-background px-2 py-1 text-center text-xs">{code}</code>)}
              </div>
              <p className="text-xs text-muted-foreground">{copy.saveCodes}</p>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <input
              value={enableCode}
              onChange={(event) => setEnableCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder={copy.confirm}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            />
            <button type="button" disabled={busy || enableCode.length !== 6} onClick={enable} className="touch-target rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {copy.enable}
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
      {message ? <p role="status" className="mt-3 text-sm text-emerald-700">{message}</p> : null}
    </section>
  );
}
