import { lazy, Suspense } from "react";
import { useApp } from "@/context/AppContext";
import FamilySignIn from "./FamilySignIn";

const ParentDashboard = lazy(() => import("@/components/parent/ParentDashboard"));

export default function FamilyRoute() {
  const { session, sessionRestoreStatus, retrySessionRestore } = useApp();
  if (session?.role !== "parent") {
    return <FamilySignIn restoreError={sessionRestoreStatus === "error"} onRetryRestore={retrySessionRestore} />;
  }
  return <Suspense fallback={<div className="flex min-h-screen items-center justify-center p-6" role="status"><p className="text-sm text-muted-foreground">Loading your family workspace…</p></div>}><ParentDashboard /></Suspense>;
}
