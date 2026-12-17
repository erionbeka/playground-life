import { lazy, Suspense } from "react";
import { useApp } from "@/context/AppContext";
import TherapistSignIn from "./TherapistSignIn";

const TherapistDashboard = lazy(() => import("@/components/therapist/TherapistDashboard"));

export default function TherapistRoute() {
  const { session, sessionRestoreStatus, retrySessionRestore } = useApp();
  if (session?.role !== "therapist") {
    return <TherapistSignIn restoreError={sessionRestoreStatus === "error"} onRetryRestore={retrySessionRestore} />;
  }
  return <Suspense fallback={<div className="flex min-h-screen items-center justify-center p-6" role="status"><p className="text-sm text-muted-foreground">Loading your dashboard…</p></div>}><TherapistDashboard /></Suspense>;
}
