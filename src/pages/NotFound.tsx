import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";

const NotFound = () => {
  const location = useLocation();
  const { lang } = useLanguage();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="text-center bg-card/85 backdrop-blur-md border border-border rounded-2xl px-8 py-10">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">{lang === "sq" ? "Ups! Faqja nuk u gjet" : "Oops! Page not found"}</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          {lang === "sq" ? "Kthehu në faqen kryesore" : "Return to Home"}
        </a>
      </div>
    </div>
  );
};

export default NotFound;
