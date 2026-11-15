import { motion } from "framer-motion";
import { reduceMotionEffects, useReducedMotionMode } from "@/lib/motion";
import { useSensory } from "@/lib/sensory";
import type { RewardResult } from "@/lib/rewards";
import { useLanguage } from "@/context/LanguageContext";

interface CelebrationTheme {
  icon: string;
  accentClass: string;
  glowClass: string;
  label: string;
}

interface Props {
  childName: string;
  childAvatar: string;
  message: string;
  themes: CelebrationTheme[];
  reward?: RewardResult | null;
  extensionPrompt?: string;
  saveStatus: "saved" | "queued";
  onContinue: () => void;
  regionRef?: (el: HTMLElement | null) => void;
}

export default function CelebrationOverlay({ childName, childAvatar, message, themes, extensionPrompt, saveStatus, onContinue, regionRef }: Props) {
  const { lang } = useLanguage();
  const reducedMotion = useReducedMotionMode();
  const { calmMode } = useSensory();
  const suppressed = reduceMotionEffects(reducedMotion, calmMode);
  const confetti = suppressed ? [] : themes.slice(0, 6);

  return (
    <motion.div
      ref={regionRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 py-6 backdrop-blur-sm"
    >
      <div data-testid="confetti-layer" className="pointer-events-none absolute inset-0 overflow-hidden">
        {confetti.map((theme, index) => (
          <motion.div
            key={`${theme.label}-${index}`}
            initial={{ opacity: 0, y: 40, scale: 0.6 }}
            animate={{
              opacity: [0, 1, 0.85],
              y: [20, -120 - index * 16, -220 - index * 20],
              x: [0, index % 2 === 0 ? -50 : 50, index % 2 === 0 ? 70 : -70],
              rotate: [0, index % 2 === 0 ? -18 : 18, index % 2 === 0 ? 10 : -10],
            }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: index * 0.18 }}
            className={`absolute bottom-10 text-4xl drop-shadow-[0_0_18px_rgba(255,255,255,0.3)] ${theme.glowClass}`}
            style={{ left: `${18 + index * 12}%` }}
          >
            {theme.icon}
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 18 }}
        className="relative z-10 w-full max-w-lg rounded-[2rem] border border-white/20 bg-[linear-gradient(160deg,rgba(17,24,39,0.96),rgba(30,41,59,0.92))] p-6 text-center shadow-[0_28px_80px_rgba(15,23,42,0.46)] sm:p-8"
      >
        <div className="mb-5 flex items-center justify-center gap-3">
          {themes.slice(0, 3).map((theme) => (
            <span key={theme.label} className={`rounded-full px-3 py-1 text-sm font-semibold text-white ${theme.accentClass}`}>
              {theme.icon} {theme.label}
            </span>
          ))}
        </div>

        <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-white/10 text-5xl shadow-[0_0_32px_rgba(255,255,255,0.14)]">
          {childAvatar}
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-white/65">{lang === "sq" ? "Seanca përfundoi" : "Session Complete"}</p>
        <h2 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl">{lang === "sq" ? `Punë e mrekullueshme, ${childName}!` : `Amazing work, ${childName}!`}</h2>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-white/82 sm:text-base">{message}</p>
        {saveStatus === "queued" ? (
          <p className="mt-3 rounded-xl border border-amber-200/30 bg-amber-200/10 px-3 py-2 text-sm text-amber-100">
            {lang === "sq" ? "U ruajt në këtë pajisje. Në pritje të sinkronizimit me klinikën." : "Saved on this device. Waiting to sync with the clinic."}
          </p>
        ) : (
          <p className="mt-3 text-xs text-white/60">{lang === "sq" ? "E dhëna e aktivitetit u ruajt në klinikë." : "Activity record saved to the clinic."}</p>
        )}

        <div className="mt-6 rounded-2xl border border-white/12 bg-white/6 p-4 text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/55">{lang === "sq" ? "Pse ka rëndësi" : "Why this matters"}</p>
          <p className="mt-2 text-sm text-white/75">
            {lang === "sq" ? "Çdo aktivitet i përfunduar e ndihmon terapistin dhe familjen të shohin cilat aftësi po forcohen dhe kur është koha për sfidën e radhës." : "Each finished activity helps the therapist and family see which skills are getting stronger and when it is time to move up to the next challenge."}
          </p>
        </div>

        {extensionPrompt ? (
          <div
            data-testid="celebration-real-world"
            className="mt-4 rounded-2xl border-2 border-white/30 bg-white/10 p-4 text-left"
          >
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-white/70">
              <span aria-hidden="true">🌍</span>
              {lang === "sq" ? "Provoje edhe në jetën e përditshme" : "Take it into the real world"}
            </p>
            <p className="mt-2 text-sm font-semibold leading-6 text-white/90">{extensionPrompt}</p>
          </div>
        ) : null}

        <button
          onClick={onContinue}
          className="mt-6 w-full rounded-full border border-white/20 bg-white/14 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/22"
        >
          {lang === "sq" ? "Vazhdo" : "Continue"}
        </button>
      </motion.div>
    </motion.div>
  );
}
