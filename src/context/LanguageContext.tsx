import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "sq";
const STORAGE_KEY = "playground-life-language";

function readInitialLanguage(): AppLanguage {
  try { return localStorage.getItem(STORAGE_KEY) === "sq" ? "sq" : "en"; }
  catch { return "en"; }
}

interface LanguageContextValue { lang: AppLanguage; setLang: (language: AppLanguage) => void; }
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(readInitialLanguage);
  const setLang = (language: AppLanguage) => {
    setLangState(language);
    try { localStorage.setItem(STORAGE_KEY, language); } catch { /* session state still updates */ }
  };
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const value = useMemo(() => ({ lang, setLang }), [lang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}