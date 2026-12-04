import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiAppProvider } from "@/context/ApiAppProvider";
import BlobBackground from "@/components/BlobBackground";
import ApiStatusBanner from "@/components/ApiStatusBanner";
import BackButtonHandler from "@/components/BackButtonHandler";
import { LanguageProvider } from "@/context/LanguageContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import TherapistRoute from "@/components/auth/TherapistRoute";
import FamilyRoute from "@/components/auth/FamilyRoute";

const Index = lazy(() => import("./pages/Index.tsx"));
const RoleSelector = lazy(() => import("@/components/RoleSelector"));
const TermsPage = lazy(() => import("./pages/Terms.tsx"));
const AcceptInvite = lazy(() => import("./pages/AcceptInvite.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const AdminDashboard = lazy(() => import("@/components/admin/AdminDashboard"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const GameLab = lazy(() => import("./pages/GameLab.tsx"));

const queryClient = new QueryClient();

const App = () => {
  const isDevLab = import.meta.env.DEV && /\\/dev\\/lab\\/?$/.test(window.location.pathname);
  if (isDevLab) {
    return (
      <LanguageProvider>
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center" aria-busy="true" aria-label="Loading" />}>
          <GameLab />
        </Suspense>
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider>
      <QueryClientProvider client={queryClient}>
        <ApiAppProvider>
          <TooltipProvider>
            <div className="relative min-h-screen overflow-x-clip bg-background">
              <BlobBackground />
              <LanguageSwitcher />
              <ApiStatusBanner />
              <div className="relative z-10 min-h-screen">
                <Toaster />
                <Sonner />
                <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\\/$/, "")}>
                  <BackButtonHandler />
                  <Suspense fallback={<div className="flex min-h-screen items-center justify-center" aria-busy="true" aria-label="Loading" />}>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/enter" element={<RoleSelector />} />
                      <Route path="/terms" element={<TermsPage />} />
                      <Route path="/accept-invite" element={<AcceptInvite />} />
                      <Route path="/reset" element={<ResetPassword />} />
                      <Route path="/therapist" element={<TherapistRoute />} />
                      <Route path="/family" element={<FamilyRoute />} />
                      <Route path="/admin" element={<AdminDashboard />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </Suspense>
                </BrowserRouter>
              </div>
            </div>
          </TooltipProvider>
        </ApiAppProvider>
      </QueryClientProvider>
    </LanguageProvider>
  );
};

export default App;
