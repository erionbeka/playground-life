import { RESPONSE_MODE_OPTIONS, ResponseMode } from "@/lib/responseModes";
import { useLanguage } from "@/context/LanguageContext";
interface Props { onResponse: (mode: ResponseMode) => void; className?: string; }
const SQ_MODES: Record<string, { label: string; hint: string }> = {
  "vocal/verbal": { label: "Me fjalë", hint: "Përgjigju duke folur" },
  "gesture/pointing": { label: "Me gjest ose duke treguar", hint: "Tregoje përgjigjen me gisht ose me gjest" },
  
  "symbol selection": { label: "Zgjedh simbol", hint: "Zgjidhe një figurë ose simbol" },
  "switch/scanning": { label: "Përdor ndërprerësin", hint: "Shtype ndërprerësin për të përzgjedhur" },
  dwell: { label: "Me qëndrim", hint: "Mbaje treguesin mbi objekt" },
  touch: { label: "Prek ekranin", hint: "Preke ekranin për të dhënë përgjigjen" },
};
export default function ResponseModes({ onResponse, className = "" }: Props) {
  const { lang } = useLanguage();
  return (
    <div role="group" aria-label={lang === "sq" ? "Përgjigju në një mënyrë tjetër" : "Answer another way"} className={`rounded-2xl border border-dashed border-border bg-card/70 p-3 text-left ${className}`}>
      <p className="text-[11px] font-black uppercase tracking-[0.18em] text-muted-foreground">
        {lang === "sq" ? "Përgjigju ndryshe? Preke për ta regjistruar" : "Answer another way? Tap to count it"}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {RESPONSE_MODE_OPTIONS.map((option) => {
          const translated = SQ_MODES[option.id];
          const label = lang === "sq" && translated ? translated.label : option.label;
          const hint = lang === "sq" && translated ? translated.hint : option.hint;
          return (
            <button key={option.id} type="button" title={hint} aria-label={lang === "sq" ? `Përgjigjja u dha: ${label}` : `Answered by: ${label}`} onClick={() => onResponse(option.id)} className="touch-target inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary">
              <span aria-hidden="true">{option.emoji}</span>
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
