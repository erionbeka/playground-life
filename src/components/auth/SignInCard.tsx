import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

interface Props {
  title: string;
  description: string;
  submitLabel: string;
  error?: string;
  restoreError?: boolean;
  onBack?: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}

export default function SignInCard({ title, description, submitLabel, error, restoreError, onBack, onSubmit, children }: Props) {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-white/35 bg-card/82 p-6 shadow-[0_24px_70px_rgba(21,31,56,0.16)] backdrop-blur-xl sm:p-8">
          <button type="button" onClick={() => { onBack?.(); navigate("/enter"); }} className="touch-target -ml-2 mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground">
            ← Back
          </button>
          <div className="mb-8 text-center">
            <h1 className="mb-2 font-display text-3xl font-extrabold text-foreground">{title}</h1>
            <p className="text-sm text-muted-foreground sm:text-base">{description}</p>
          </div>
          {restoreError ? <p role="alert" className="mb-4 text-sm text-destructive">We couldn't restore your previous session. You can try signing in again.</p> : null}
          <form className="space-y-4" onSubmit={onSubmit}>
            {children}
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <button type="submit" className="touch-target w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground shadow-[0_16px_40px_rgba(77,170,206,0.28)] transition hover:brightness-105">{submitLabel}</button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
