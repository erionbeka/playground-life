import { useLanguage } from "@/context/LanguageContext";

interface RoundProgressProps { current: number; total: number; className?: string; }
export default function RoundProgress({ current, total, className = "" }: RoundProgressProps) {
  const seen = total > 0 ? Math.min(current + 1, total) : 1;
  const { lang } = useLanguage();
  return (
    <p aria-live="polite" className={`text-xs font-bold uppercase tracking-wide text-muted-foreground ${className}`}>
      {lang === "sq" ? `Hapi ${seen} nga ${total}` : `Step ${seen} of ${total}`}
    </p>
  );
}
