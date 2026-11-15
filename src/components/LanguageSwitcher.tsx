import { Languages } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function LanguageSwitcher() {
  const { lang, setLang } = useLanguage();
  return (
    <div className="fixed right-4 top-[max(0.75rem,env(safe-area-inset-top))] z-[90] flex items-center gap-1 rounded-full border border-border/80 bg-card/95 p-1 shadow-lg backdrop-blur" aria-label={lang === "sq" ? "Zgjedh gjuhën" : "Choose language"}>
      <Languages size={15} className="ml-2 text-muted-foreground" aria-hidden="true" />
      <button type="button" onClick={() => setLang(lang === "en" ? "sq" : "en")} className="touch-target rounded-full px-3 py-1.5 text-xs font-extrabold text-foreground transition hover:bg-accent" aria-label={lang === "en" ? "Kalo në shqip" : "Switch to English"} title={lang === "en" ? "Kalo në shqip" : "Switch to English"}>
        {lang === "en" ? "SQ" : "EN"}
      </button>
    </div>
  );
}