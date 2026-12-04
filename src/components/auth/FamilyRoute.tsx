import { lazy, Suspense } from "react";
import { useApp } from "@/context/AppContext";
import FamilySignIn from "./FamilySignIn";

const ParentDashboard = lazy(() => import("@/components/parent/ParentDashboard"));

export default function FamilyRoute() {
  const { session, sessionRestoreStatus, retrySessionRestore } = useApp();
  if (sessionRestoreStatus === "idle" || sessionRestoreStatus === "restoring") {
    return <div className="flex min-h-screen items-center justify-center p-6" role="status" aria-live="polite"><p className="text-sm text-muted-foreground">Restoring your session…</p></div>;
  }
  if (session?.role !== "parent" || sessionRestoreStatus === "error") {
    return <FamilySignIn restoreError={sessionRestoreStatus === "error"} onRetryRestore={retrySessionRestore} />;
  }
  return <Suspense fallback={<div className="flex min-h-screen items-center justify-center p-6" role="status"><p className="text-sm text-muted-foreground">Loading your family workspace…</p></div>}><ParentDashboard /></Suspense>;
}
