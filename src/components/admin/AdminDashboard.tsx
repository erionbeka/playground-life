import PasswordInput from "@/components/ui/PasswordInput";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/context/LanguageContext";
import { FamilyMember, useApp } from "@/context/AppContext";
import { ApiError, productionApi, type ApiPlatformClinic, type ApiPlatformUser } from "@/lib/productionApi";
import { emptySkillProfile } from "@/lib/skills";
import { toast } from "@/components/ui/sonner";
import GameApprovals from "./GameApprovals";
import { AdminMfaSettings } from "./AdminMfaSettings";
import { formatAppDateTime } from "@/lib/dateTime";

type Tab = "overview" | "staff" | "families" | "content" | "settings" | "activity";

/**
 * A temporary password for a caregiver account.
 *
 * The server requires twelve characters, so the generated value has to be
 * longer than that or the reset is rejected. The earlier version produced
 * eleven characters at most, which meant the reset never worked.
 */
function generateTemporaryPassword(): string {
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const all = `${lower}${upper}${digits}`;

  // Rejection sampling avoids the modulo bias caused by value % alphabet.length.
  // Each call draws fresh cryptographic randomness from the Web Crypto API.
  const randomIndex = (maxExclusive: number): number => {
    const range = 0x1_0000_0000;
    const limit = range - (range % maxExclusive);
    const value = new Uint32Array(1);

    do {
      crypto.getRandomValues(value);
    } while (value[0] >= limit);

    return value[0] % maxExclusive;
  };

  const characters = [
    lower[randomIndex(lower.length)],
    upper[randomIndex(upper.length)],
    digits[randomIndex(digits.length)],
  ];

  while (characters.length < 16) {
    characters.push(all[randomIndex(all.length)]);
  }

  // Fisher-Yates shuffle with independent, unbiased cryptographic draws.
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1);
    [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
  }

  return characters.join("");
}

const tabs: { key: Tab; label: string; labelSq: string }[] = [
  { key: "overview", label: "Overview", labelSq: "Përmbledhje" },
  { key: "staff", label: "Staff", labelSq: "Stafi" },
  { key: "families", label: "Families", labelSq: "Familjet" },
  { key: "content", label: "Content", labelSq: "Përmbajtja" },
  { key: "settings", label: "Settings", labelSq: "Cilësimet" },
  { key: "activity", label: "Activity", labelSq: "Aktiviteti" },
];

export default function AdminDashboard() {
  const { setRole, session, signInAdmin, signOut, adminUsers, therapistUsers, addStaffUser, inviteStaffUser, addChild, addFamilyMember, children, archivedChildren, loadArchivedChildren, restoreChild, assignments, issueFamilyInvite, resetFamilyCredentials, auditLog, sessionRestoreStatus, retrySessionRestore } = useApp();
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const copy = lang === "sq" ? {
    back: "Mbrapa", signIn: "Hyrja e administratës së klinikës", signInHelp: "Menaxho qasjen në klinikë, regjistrimin e përdoruesve dhe gatishmërinë e platformës.", mfaCode: "Kodi i autentifikimit", mfaHelp: "Shkruaj kodin 6-shifror ose nje kod rezervë.", mfaInvalid: "Kodi i autentifikimit nuk është i saktë. Provo përsëri.", verifyMfa: "Verifiko kodin", useAnotherAccount: "Përdor llogari tjetër", email: "Email-i i administratorit", password: "Fjalëkalimi", signInButton: "Hyr", signOut: "Dil", platformDirectory: "Lista e përdoruesve të platformës", signedIn: "Hyrë si", accountMetadata: "Të dhënat e llogarive nëpër klinika", clinics: "Klinikat", noClinics: "Nuk u gjet asnjë klinikë.", accounts: "Llogaritë", loading: "Duke ngarkuar llogaritë…", name: "Emri", emailCol: "Email-i", role: "Roli", clinic: "Klinika", accountStatus: "Statusi i llogarisë", lastSignIn: "Hyrja e fundit", never: "Asnjëherë", noAccounts: "Nuk u gjet asnjë llogari.", dashboard: "Paneli i administratës së klinikës", sections: "Seksionet e panelit", overview: "Përmbledhje", staff: "Stafi", families: "Familjet", content: "Përmbajtja", settings: "Cilësimet", activity: "Aktiviteti i terapistëve", staffAccounts: "Llogaritë e stafit të klinikës", familyActivation: "Familje që presin aktivizimin", approvals: "Caktime që presin miratim", goalsAchieved: "Qëllimet e arritura në të gjitha rastet", audit: "Aktiviteti i fundit i auditimit", watchlist: "Lista e çështjeve për përcjellje", allFamiliesActive: "Të gjitha llogaritë e familjeve janë aktive.", noBlockedApprovals: "Nuk ka caktime që presin miratim.", auditLight: "Aktiviteti i auditimit është ende i ulët, gjë që pritet në të dhënat demo.", auditConsistent: "Historiku i auditimit regjistrohet rregullisht për hyrjet dhe ndryshimet në caktime.", addStaff: "Shto llogari të stafit", therapist: "Terapist", admin: "Administrator", fullName: "Emri dhe mbiemri", tempPassword: "Fjalëkalim i përkohshëm", inviteEmail: "Adresa e email-it të terapistit", admins: "Administratorët", therapists: "Terapistët", onboarding: "Regjistrimi i fëmijëve dhe familjeve", childName: "Emri i fëmijës", diagnosis: "Zgjedh diagnozën…", other: "Tjetër", summary: "Përmbledhje", avatar: "Avatari", age: "Mosha", dateOfBirth: "Data e lindjes", dobNeedsConfirmation: "Duhet konfirmuar data e lindjes", signInLabel: "Hyrja", credentials: "Të dhënat e hyrjes", tempPasswordLabel: "Fjalëkalimi i përkohshëm", inviteCode: "Kodi i ftesës", noFamily: "Ende nuk ka anëtarë të familjes.", familyName: "Emri", phone: "Numri i telefonit", minPassword: "Fjalëkalim i përkohshëm (minimumi 12 karaktere)", parent: "Prindi", sibling: "Vëlla ose motër", grandparent: "Gjysh ose gjyshe", auntUncle: "Teze, hallë, dajë ose axhë", createCredentials: "Krijo të dhënat e hyrjes", cancel: "Anulo", noChildren: "Ende nuk ka fëmijë. Shto një fëmijë për të filluar.", archived: "Fëmijët e arkivuar", archivedHelp: "Profilet e arkivuara nuk përfshihen në aktivitetet aktuale të klinikës.", loadingArchived: "Duke ngarkuar profilet e arkivuara…", noArchived: "Nuk u gjetën fëmijë të arkivuar.", therapistActivity: "Aktiviteti i terapistëve", noTherapistActivity: "Ende nuk ka aktivitet të terapistëve.", clinicSettings: "Cilësimet e klinikës", clinicName: "Emri i klinikës"
  } : {
    back: "Back", signIn: "Clinic Admin Sign In", signInHelp: "Manage clinic access, user onboarding, and platform settings.", mfaCode: "Authenticator code", mfaHelp: "Enter the six-digit authenticator code or a backup code.", mfaInvalid: "That authenticator code is invalid. Try again.", verifyMfa: "Verify code", useAnotherAccount: "Use another account", email: "Admin email", password: "Password", signInButton: "Sign In", signOut: "Sign Out", platformDirectory: "Platform User Directory", signedIn: "Signed in as", accountMetadata: "account metadata across clinics", clinics: "Clinics", noClinics: "No clinics found.", accounts: "Accounts", loading: "Loading accounts…", name: "Name", emailCol: "Email", role: "Role", clinic: "Clinic", accountStatus: "Account status", lastSignIn: "Last sign-in", never: "Never", noAccounts: "No accounts found.", dashboard: "Clinic Admin Dashboard", sections: "Admin dashboard sections", overview: "Overview", staff: "Staff", families: "Families", content: "Content", settings: "Settings", activity: "Therapist activity", staffAccounts: "Clinic staff accounts", familyActivation: "Families awaiting activation", approvals: "Assignments awaiting approval", goalsAchieved: "Goals achieved across caseload", audit: "Recent Audit Activity", watchlist: "Operational Watchlist", allFamiliesActive: "All current family accounts are active.", noBlockedApprovals: "No assignments are blocked on approval.", auditLight: "Audit activity is still light, which is expected in demo data.", auditConsistent: "Audit history is being captured consistently for sign-ins and assignment changes.", addStaff: "Add Staff Account", therapist: "Therapist", admin: "Admin", fullName: "Full name", tempPassword: "Temporary password", inviteEmail: "Therapist email address", admins: "Admins", therapists: "Therapists", onboarding: "Children & Family Onboarding", childName: "Child's name", diagnosis: "Select diagnosis...", other: "Other", summary: "Summary", avatar: "Avatar", age: "Age", dateOfBirth: "Date of birth", dobNeedsConfirmation: "Date of birth needs confirmation", signInLabel: "Sign in", credentials: "Credentials", tempPasswordLabel: "Temporary password", inviteCode: "Invite code", noFamily: "No family members yet.", familyName: "Name", phone: "Phone number", minPassword: "Temporary password (min 12 characters)", parent: "Parent", sibling: "Sibling", grandparent: "Grandparent", auntUncle: "Aunt/Uncle", createCredentials: "Create Credentials", cancel: "Cancel", noChildren: "No children yet. Add a child to get started.", archived: "Archived children", archivedHelp: "Archived profiles are excluded from active clinic workflows.", loadingArchived: "Loading archived profiles...", noArchived: "No archived children found.", therapistActivity: "Therapist activity", noTherapistActivity: "No therapist activity yet.", clinicSettings: "Clinic settings", clinicName: "Clinic name"
  };
  const tabLabel = (key: Tab) => ({ overview: copy.overview, staff: copy.staff, families: copy.families, content: copy.content, settings: copy.settings, activity: copy.activity })[key];
  const [tab, setTab] = useState<Tab>("overview");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [error, setError] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [clinicMsg, setClinicMsg] = useState("");
  const [staffRole, setStaffRole] = useState<"admin" | "therapist">("therapist");
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffInviteMode, setStaffInviteMode] = useState<"password" | "invite">("password");
  const [staffInviteEmail, setStaffInviteEmail] = useState("");
  const [generatedPasswords, setGeneratedPasswords] = useState<Record<string, { value: string; expiresAt: number }>>({});
  const [generatedInvites, setGeneratedInvites] = useState<Record<string, string>>({});

  // Each revealed caregiver credential expires independently after 60 seconds.
  useEffect(() => {
    const expirations = Object.values(generatedPasswords).map((entry) => entry.expiresAt);
    if (expirations.length === 0) return;

    const nextExpiry = Math.min(...expirations);
    const timeout = window.setTimeout(() => {
      const now = Date.now();
      setGeneratedPasswords((current) => Object.fromEntries(
        Object.entries(current).filter(([, entry]) => entry.expiresAt > now)
      ));
    }, Math.max(0, nextExpiry - Date.now()));

    return () => window.clearTimeout(timeout);
  }, [generatedPasswords]);
  const [showAddChild, setShowAddChild] = useState(false);
  const [showArchivedChildren, setShowArchivedChildren] = useState(false);
  const [archivedChildrenLoaded, setArchivedChildrenLoaded] = useState(false);
  const [loadingArchivedChildren, setLoadingArchivedChildren] = useState(false);
  const [restoringChildId, setRestoringChildId] = useState<string | null>(null);
  const [platformUsers, setPlatformUsers] = useState<ApiPlatformUser[]>([]);
  const [platformClinics, setPlatformClinics] = useState<ApiPlatformClinic[]>([]);
  const [platformUsersLoading, setPlatformUsersLoading] = useState(false);
  const [platformUsersError, setPlatformUsersError] = useState("");

  useEffect(() => {
    if (!session?.isSuperadmin) return;
    let active = true;
    setPlatformUsersLoading(true);
    setPlatformUsersError("");
    productionApi.listPlatformUsers()
      .then(({ users, clinics }) => {
        if (active) {
          setPlatformUsers(users);
          setPlatformClinics(clinics);
        }
      })
      .catch((cause) => {
        if (active) setPlatformUsersError(cause instanceof Error ? cause.message : "Couldn't load platform accounts.");
      })
      .finally(() => {
        if (active) setPlatformUsersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.isSuperadmin]);


  const toggleArchivedChildren = async () => {
    const opening = !showArchivedChildren;
    setShowArchivedChildren(opening);
    if (!opening || archivedChildrenLoaded || loadingArchivedChildren) return;

    setLoadingArchivedChildren(true);
    try {
      await loadArchivedChildren();
      setArchivedChildrenLoaded(true);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Couldn't load archived children.");
    } finally {
      setLoadingArchivedChildren(false);
    }
  };

  const handleRestoreChild = async (childId: string) => {
    setRestoringChildId(childId);
    try {
      await restoreChild(childId);
      toast.success("Child profile restored.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Couldn't restore this child.");
    } finally {
      setRestoringChildId(null);
    }
  };

  useEffect(() => {
    if (!session || session.isSuperadmin) return;
    const API = import.meta.env.VITE_API_URL || "";
    fetch(`${API}/api/auth/clinic`)
      .then((r) => r.json())
      .then((d) => { if (d?.clinic?.name) setClinicName(d.clinic.name); })
      .catch(() => {});
  }, [session]);
  const [childName, setChildName] = useState("");
  const [childAvatar, setChildAvatar] = useState("🧒");
  const [childBirthDate, setChildBirthDate] = useState("");
  const [childDiagnosis, setChildDiagnosis] = useState("");
  const [childNotes, setChildNotes] = useState("");
  const [addingFamilyTo, setAddingFamilyTo] = useState<string | null>(null);
  const [fmName, setFmName] = useState("");
  const [fmRelationship, setFmRelationship] = useState<FamilyMember["relationship"]>("parent");
  const [fmAvatar, setFmAvatar] = useState("👩");
  const [fmPhoneNumber, setFmPhoneNumber] = useState("");
  const [fmPassword, setFmPassword] = useState("");
  const childAvatars = ["👧", "👦", "👶", "🧒"];
  const fmAvatars = ["👩", "👨", "👧", "👦", "👵", "👴"];

  const resetAddChildForm = () => {
    setChildName("");
    setChildAvatar("🧒");
    setChildBirthDate("");
    setChildDiagnosis("");
    setChildNotes("");
    setShowAddChild(false);
  };

  const saveChild = async () => {
    if (!childName.trim()) {
      toast.error("Enter the child's name.");
      return;
    }
    const birthDate = new Date(`${childBirthDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(childBirthDate) || !Number.isFinite(birthDate.getTime()) || birthDate.toISOString().slice(0, 10) !== childBirthDate) {
      toast.error("Enter a valid date of birth.");
      return;
    }
    const today = new Date();
    let parsedAge = today.getUTCFullYear() - birthDate.getUTCFullYear();
    if (today.getUTCMonth() < birthDate.getUTCMonth() || (today.getUTCMonth() === birthDate.getUTCMonth() && today.getUTCDate() < birthDate.getUTCDate())) parsedAge -= 1;
    if (parsedAge < 2 || parsedAge > 18) {
      toast.error("Child must be between 2 and 18 years old.");
      return;
    }
    try {
      await addChild({
        name: childName.trim(),
        age: parsedAge,
        birthDate: childBirthDate,
        birthDateConfirmed: true,
        avatar: childAvatar,
        notes: childNotes,
        diagnosis: childDiagnosis || undefined,
        familyMembers: [],
        personalizationProfile: {
          preferredStyle: "mixed",
          communicationLevel: "phrases",
          reinforcementType: "social-praise",
          promptLevel: "verbal",
          transitionDifficulty: "moderate",
          interests: [],
          strengths: [],
          supportNeeds: [],
          sensoryPreferences: [],
          triggerPatterns: [],
          regulationSupports: [],
          clinicalRatings: {
            communicationSupport: 3,
            regulationSupport: 3,
            transitionSupport: 3,
            promptDependence: 3,
            reinforcementResponse: 3,
          },
          clinicalRatingHistory: [],
        },
        therapyGoals: [],
        skillProfile: emptySkillProfile(),
        progressionSettings: { autoAdvance: true, approvalRequired: true, recommendedDifficulty: "easy", maxDifficulty: "hard" },
      });
      toast.success(`Added ${childName.trim()} to the clinic.`);
      resetAddChildForm();
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.code === "network"
          ? "Can't reach the clinic server. Nothing was saved."
          : error instanceof Error
            ? error.message
            : "Couldn't add the child. Nothing was saved."
      );
    }
  };

  const resetFamilyForm = () => {
    setFmName("");
    setFmRelationship("parent");
    setFmAvatar("👩");
    setFmPhoneNumber("");
    setFmPassword("");
    setAddingFamilyTo(null);
  };

  const handleAddFamily = async (childId: string) => {
    if (!fmName.trim() || !fmPhoneNumber.trim() || fmPassword.trim().length < 12) return;
    try {
      const inviteCode = await addFamilyMember(childId, {
        name: fmName.trim(),
        relationship: fmRelationship,
        avatar: fmAvatar,
        phoneNumber: fmPhoneNumber.trim(),
        password: fmPassword,
      });
      if (inviteCode) setGeneratedInvites((current) => ({ ...current, [fmPhoneNumber.trim()]: inviteCode }));
      toast.success(`Added ${fmName.trim()} to the family.`);
      resetFamilyForm();
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.code === "network"
          ? "Can't reach the clinic server. Nothing was saved."
          : error instanceof Error
            ? error.message
            : "Couldn't add the family member. Nothing was saved."
      );
    }
  };

  const familyRows = useMemo(
    () =>
      children.flatMap((child) =>
        child.familyMembers.map((familyMember) => ({
          child,
          familyMember,
        }))
      ),
    [children]
  );

  const pendingFamilies = familyRows.filter(({ familyMember }) => familyMember.credentialStatus === "pending").length;
  const pendingApprovals = assignments.filter((assignment) => assignment.therapistApproval === "pending").length;
  const achievedGoals = children.flatMap((child) => child.therapyGoals).filter((goal) => goal.status === "achieved").length;
  const activeGoals = children.flatMap((child) => child.therapyGoals).filter((goal) => goal.status !== "paused").length;

  if (session?.role !== "admin" && sessionRestoreStatus === "restoring") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg">
          <h1 className="mb-3 font-display text-2xl font-bold text-foreground">
            Restoring your session
          </h1>
          <p className="text-sm text-muted-foreground">
            Please wait while we reconnect you to the admin dashboard.
          </p>
        </div>
      </div>
    );
  }

  if (session?.role !== "admin" && sessionRestoreStatus === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-lg">
          <h1 className="mb-3 font-display text-2xl font-bold text-foreground">
            Couldn't restore your session
          </h1>
          <p className="mb-6 text-sm text-muted-foreground">
            We couldn't connect to the clinic server. Your session may still be valid.
            Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={retrySessionRestore}
            className="touch-target w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:brightness-105"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={() => {
              setRole("none");
              navigate("/enter");
            }}
            className="mt-3 w-full rounded-xl px-4 py-3 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground"
          >
            Back to Entry
          </button>
        </div>
      </div>
    );
  }

  if (session?.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-white/35 bg-card/82 p-6 shadow-[0_24px_70px_rgba(21,31,56,0.16)] backdrop-blur-xl sm:p-8"
          >
            <button
              onClick={() => { setRole("none"); navigate("/enter"); }}
              className="touch-target -ml-2 mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition hover:bg-accent/15 hover:text-foreground"
            >
              ← {copy.back}
            </button>
            <div className="mb-8 text-center">
              <h1 className="mb-2 font-display text-3xl font-extrabold text-foreground">{copy.signIn}</h1>
              <p className="text-sm text-muted-foreground sm:text-base">{copy.signInHelp}</p>
            </div>

            <form
              className="space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();
                try {
                  const authenticated = await signInAdmin(email, password, mfaRequired ? mfaCode : undefined);
                  if (authenticated === "mfa-required") {
                    setMfaRequired(true);
                    setError("");
                    return;
                  }
                  if (!authenticated) {
                    setError(mfaRequired ? copy.mfaInvalid : "We couldn't sign you in. Check the admin email and password.");
                    return;
                  }
                  setMfaRequired(false);
                  setMfaCode("");
                  setError("");
                } catch (err) {
                  setError(
                    err instanceof ApiError && err.code === "network"
                      ? "Can't reach the clinic server. Check your connection and try again."
                      : "We couldn't sign you in right now. Please try again."
                  );
                }
              }}
            >
              <div className="space-y-2">
                <label htmlFor="admin-email" className="block text-sm font-semibold text-foreground">{copy.email}</label>
                <input
                  id="admin-email"
                  disabled={mfaRequired}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError("");
                  }}
                  className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {mfaRequired ? (
                <div className="space-y-2">
                  <label htmlFor="admin-mfa-code" className="block text-sm font-semibold text-foreground">{copy.mfaCode}</label>
                  <p className="text-xs text-muted-foreground">{copy.mfaHelp}</p>
                  <input
                    id="admin-mfa-code"
                    type="text"
                    inputMode="text"
                    autoComplete="one-time-code"
                    maxLength={32}
                    value={mfaCode}
                    onChange={(event) => {
                      setMfaCode(event.target.value.trim().toUpperCase().slice(0, 32));
                      if (error) setError("");
                    }}
                    required
                    className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-center font-mono text-xl tracking-[0.35em] text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                <label htmlFor="admin-password" className="block text-sm font-semibold text-foreground">{copy.password}</label>
                <PasswordInput
                  id="admin-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) setError("");
                  }}
                  className="h-12 w-full rounded-xl border border-border bg-background/85 px-4 text-base text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                </div>
              )}

               {error ? <p className="text-sm text-destructive">{error}</p> : null}
               <button type="submit" className="touch-target w-full rounded-xl bg-amber-500 px-4 py-3 font-semibold text-white shadow-[0_16px_40px_rgba(194,120,27,0.28)] transition hover:brightness-105">
                 {mfaRequired ? copy.verifyMfa : copy.signInButton}
               </button>
               {mfaRequired ? (
                 <button type="button" onClick={() => { setMfaRequired(false); setMfaCode(""); setPassword(""); setError(""); }} className="w-full rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-accent/15">
                   {copy.useAnotherAccount}
                 </button>
               ) : null}
             </form>
          </motion.div>
        </div>
      </div>
    );
  }

  if (session?.isSuperadmin) {
    return (
      <div className="min-h-screen">
        <header className="flex flex-col gap-3 border-b border-border bg-card/85 px-4 py-4 pr-24 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pr-28">
          <div>
            <h1 className="font-display text-xl font-bold text-foreground">{copy.platformDirectory}</h1>
            <p className="text-sm text-muted-foreground">{copy.signedIn} {session.displayName} · {copy.accountMetadata}</p>
          </div>
          <button type="button" onClick={async () => { await signOut(); navigate("/enter"); }} className="touch-target inline-flex self-start items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-bold text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:self-auto">
            Sign Out
          </button>
        </header>
        <main className="mx-3 my-6 rounded-xl border border-border bg-card/88 p-4 sm:mx-6 sm:p-6">
          <div className="mb-6"><AdminMfaSettings lang={lang} /></div>
          {!platformUsersLoading && !platformUsersError ? (
            <section className="mb-8">
              <h2 className="mb-3 font-display text-lg font-bold text-foreground">{copy.clinics} ({platformClinics.length})</h2>
              {platformClinics.length === 0 ? (
                <p className="text-sm text-muted-foreground">{copy.noClinics}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {platformClinics.map((clinic) => (
                    <li key={clinic.id} className="rounded-xl border border-border bg-muted/50 p-3">
                      <p className="font-semibold text-foreground">{clinic.name}</p>
                      <p className="text-xs text-muted-foreground">{clinic.user_count} accounts</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
                    <h2 className="mb-4 font-display text-lg font-bold text-foreground">{copy.accounts}</h2>
          {platformUsersLoading ? <p className="text-sm text-muted-foreground">{copy.loading}</p> : null}
          {platformUsersError ? <p role="alert" className="text-sm text-destructive">{platformUsersError}</p> : null}
          {!platformUsersLoading && !platformUsersError ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="px-3 py-2 font-semibold">{copy.name}</th>
                    <th className="px-3 py-2 font-semibold">{copy.emailCol}</th>
                    <th className="px-3 py-2 font-semibold">{copy.role}</th>
                    <th className="px-3 py-2 font-semibold">{copy.clinic}</th>
                    <th className="px-3 py-2 font-semibold">{copy.accountStatus}</th>
                    <th className="px-3 py-2 font-semibold">{copy.lastSignIn}</th>
                  </tr>
                </thead>
                <tbody>
                  {platformUsers.map((user) => (
                    <tr key={user.id} className="border-b border-border/70">
                      <td className="px-3 py-3 font-medium text-foreground">{user.name}</td>
                      <td className="px-3 py-3 text-muted-foreground">{user.email || "—"}</td>
                      <td className="px-3 py-3 capitalize text-muted-foreground">{user.role}</td>
                      <td className="px-3 py-3 text-muted-foreground">{user.clinic_name}</td>
                      <td className="px-3 py-3 text-muted-foreground">{user.credential_status}</td>
                      <td className="px-3 py-3 text-muted-foreground">{user.last_signed_in_at ? formatAppDateTime(user.last_signed_in_at, lang) : copy.never}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {platformUsers.length === 0 ? <p className="py-4 text-sm text-muted-foreground">{copy.noAccounts}</p> : null}
            </div>
          ) : null}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="flex flex-col gap-3 border-b border-border bg-card/85 px-4 py-3 pr-24 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4 sm:pr-28">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-bold text-foreground sm:text-xl">{copy.dashboard}</h1>
          <p className="truncate text-xs text-muted-foreground">Signed in as {session.displayName}</p>
        </div>
        <button type="button" onClick={async () => { await signOut(); navigate("/enter"); }} className="touch-target inline-flex self-start items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-bold text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:self-auto">
          Sign Out
        </button>
      </header>

      <nav aria-label={copy.sections} className="mx-auto flex w-full max-w-[1600px] gap-2 overflow-x-auto px-3 pt-4 sm:px-6 sm:pt-5">
        {tabs.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setTab(entry.key)}
            aria-current={tab === entry.key ? "page" : undefined}
            className={`touch-target shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 font-display text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset sm:px-5 ${tab === entry.key ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-card/60 hover:text-foreground"}`}
          >
            {lang === "sq" ? entry.labelSq : entry.label}
          </button>
        ))}
      </nav>

      <main className="mx-auto mb-8 w-full max-w-[1600px] min-w-0 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="rounded-3xl border border-border/80 bg-card/80 p-3 shadow-sm sm:p-6">
        {tab === "overview" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-2xl font-bold text-foreground">{adminUsers.length + therapistUsers.length}</p>
                <p className="text-xs text-muted-foreground">{copy.staffAccounts}</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-2xl font-bold text-foreground">{pendingFamilies}</p>
                <p className="text-xs text-muted-foreground">{copy.familyActivation}</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-2xl font-bold text-foreground">{pendingApprovals}</p>
                <p className="text-xs text-muted-foreground">{copy.approvals}</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-2xl font-bold text-foreground">{activeGoals > 0 ? Math.round((achievedGoals / activeGoals) * 100) : 0}%</p>
                <p className="text-xs text-muted-foreground">{copy.goalsAchieved}</p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="mb-3 font-display text-lg font-bold text-foreground">{copy.audit}</h2>
                <div className="space-y-2">
                  {auditLog.slice(0, 10).map((entry) => (
                    <div key={entry.id} className="rounded-xl border border-border bg-card p-3">
                      <p className="text-sm font-semibold text-foreground">{entry.action.replace(/_/g, " ")}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{entry.details}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        {entry.actorRole} · {formatAppDateTime(entry.createdAt, lang)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-muted p-4">
                <h2 className="mb-3 font-display text-lg font-bold text-foreground">{copy.watchlist}</h2>
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>{pendingFamilies > 0 ? `${pendingFamilies} family accounts still need onboarding completion.` : copy.allFamiliesActive}</p>
                  <p>{pendingApprovals > 0 ? `${pendingApprovals} assignments still need therapist approval before progression.` : copy.noBlockedApprovals}</p>
                  <p>{auditLog.length < 10 ? "Audit activity is still light, which is expected in demo data." : copy.auditConsistent}</p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "staff" ? (
          <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="rounded-2xl bg-muted p-4">
              <h2 className="mb-4 font-display text-lg font-bold text-foreground">{copy.addStaff}</h2>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    onClick={() => setStaffInviteMode("password")}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${staffInviteMode === "password" ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}
                  >
                    Create with password
                  </button>
                  <button
                    onClick={() => setStaffInviteMode("invite")}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${staffInviteMode === "invite" ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}
                  >
                    Invite by email
                  </button>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setStaffRole("therapist")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${staffRole === "therapist" ? "bg-primary text-primary-foreground" : "bg-card text-foreground"}`}>{copy.therapist}</button>
                  {session?.canManageAdmins ? <button onClick={() => setStaffRole("admin")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${staffRole === "admin" ? "bg-amber-500 text-white" : "bg-card text-foreground"}`}>{copy.admin}</button> : null}
                </div>
                {staffInviteMode === "password" ? (
                  <>
                    <input value={staffName} onChange={(event) => setStaffName(event.target.value)} placeholder={copy.fullName} className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground" />
                    <input value={staffEmail} onChange={(event) => setStaffEmail(event.target.value)} placeholder="Email" className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground" />
                    <PasswordInput value={staffPassword} onChange={(event) => setStaffPassword(event.target.value)} placeholder={copy.tempPassword} className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground" />
                    <button
                      onClick={async () => {
                        if (!staffName.trim() || !staffEmail.trim() || !staffPassword.trim()) return;
                        try {
                          await addStaffUser({
                            role: staffRole,
                            name: staffName.trim(),
                            email: staffEmail.trim(),
                            clinicName: adminUsers[0]?.clinicName || "Playground Life Clinic",
                            password: staffPassword,
                          });
                          toast.success(`Created the ${staffRole} account for ${staffName.trim()}.`);
                          setStaffName("");
                          setStaffEmail("");
                          setStaffPassword("");
                        } catch (error) {
                          toast.error(
                            error instanceof ApiError && error.code === "network"
                              ? "Can't reach the clinic server. Nothing was saved."
                              : error instanceof Error
                                ? error.message
                                : "Couldn't create the account. Nothing was saved."
                          );
                        }
                      }}
                      className="touch-target rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
                    >
                      Create Staff Account
                    </button>
                  </>
                ) : null}
                {staffInviteMode === "invite" ? (
                  <div className="space-y-3">
                    <input
                      value={staffInviteEmail}
                      onChange={(event) => setStaffInviteEmail(event.target.value)}
                      placeholder="therapist@example.com"
                      type="email"
                      className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
                    />
                    <button
                      onClick={async () => {
                        const email = staffInviteEmail.trim();
                        if (!email) return;
                        try {
                          await inviteStaffUser({ email, role: staffRole });
                          toast.success(`Invitation queued for ${email}. They can set their own password from the email link.`);
                          setStaffInviteEmail("");
                        } catch (error) {
                          toast.error(
                            error instanceof ApiError && error.code === "network"
                              ? "Can't reach the clinic server. The invitation was not sent."
                              : error instanceof Error
                                ? error.message
                                : "Couldn't send the invitation."
                          );
                        }
                      }}
                      className="touch-target rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
                    >
                      Send invitation
                    </button>
                    <p className="text-xs text-muted-foreground">
                      The invite link expires in 7 days. The email is sent by the mail worker
                      (<span className="font-mono">npm run mail:worker</span>).
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="mb-3 font-display text-lg font-bold text-foreground">{copy.admins}</h2>
                <div className="space-y-2">
                  {adminUsers.map((user) => (
                    <div key={user.id} className="rounded-xl border border-border bg-card p-3">
                      <p className="font-semibold text-foreground">{user.name}</p>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      {session?.canManageAdmins ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const API = import.meta.env.VITE_API_URL || "";
                              const grant = !user.canManageAdmins;
                              try {
                                const res = await fetch(`${API}/api/auth/staff/${user.id}/admin-management-permission`, {
                                  method: "PATCH",
                                  credentials: "include",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ canManageAdmins: grant }),
                                });
                                const data = await res.json();
                                if (!res.ok) throw new Error(data.error || "Permission update failed");
                                toast.success(grant ? "Admin-management permission granted." : "Admin-management permission revoked.");
                                window.location.reload();
                              } catch (error) {
                                toast.error(error instanceof Error ? error.message : "Permission update failed.");
                              }
                            }}
                            className="touch-target rounded-lg bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
                          >
                            {user.canManageAdmins ? "Revoke admin-management permission" : "Grant admin-management permission"}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const API = import.meta.env.VITE_API_URL || "";
                              const token = localStorage.getItem("accessToken");
                              const res = await fetch(`${API}/api/auth/staff/${user.id}/reset-password`, {
                                method: "POST",
                                credentials: "include",
                                headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                                body: JSON.stringify({}),
                              });
                              const data = await res.json();
                              if (res.ok) toast.success(`Password reset link queued for ${user.email}. Delivery is not yet confirmed.`);
                              else toast.error(data.error || "Failed");
                            }}
                            className="touch-target rounded-lg bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
                          >
                            Reset password
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const API = import.meta.env.VITE_API_URL || "";
                              const token = localStorage.getItem("accessToken");
                              const res = await fetch(`${API}/api/auth/staff/${user.id}`, { method: "DELETE", credentials: "include", headers: token ? { Authorization: `Bearer ${token}` } : {} });
                              if (res.ok) toast.success("Deleted"); else toast.error("Failed");
                            }}
                            className="touch-target rounded-lg bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-muted p-4">
                <h2 className="mb-3 font-display text-lg font-bold text-foreground">{copy.therapists}</h2>
                <div className="space-y-2">
                  {therapistUsers.map((user) => (
                    <div key={user.id} className="rounded-xl border border-border bg-card p-3">
                      <p className="font-semibold text-foreground">{user.name}</p>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const API = import.meta.env.VITE_API_URL || "";
                            const token = localStorage.getItem("accessToken");
                            const res = await fetch(`${API}/api/auth/staff/${user.id}/reset-password`, {
                              method: "POST",
                              credentials: "include",
                              headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                              body: JSON.stringify({}),
                            });
                            const data = await res.json();
                            if (res.ok) toast.success(`Password reset link queued for ${user.email}. Delivery is not yet confirmed.`);
                            else toast.error(data.error || "Failed");
                          }}
                          className="touch-target rounded-lg bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
                        >
                          Reset password
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const API = import.meta.env.VITE_API_URL || "";
                            const token = localStorage.getItem("accessToken");
                            const res = await fetch(`${API}/api/auth/staff/${user.id}/status`, {
                              method: "PATCH",
                              credentials: "include",
                              headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                              body: JSON.stringify({ status: "suspended" }),
                            });
                            if (res.ok) toast.success("Suspended"); else toast.error("Failed");
                          }}
                          className="touch-target rounded-lg bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600"
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const API = import.meta.env.VITE_API_URL || "";
                            const token = localStorage.getItem("accessToken");
                            const res = await fetch(`${API}/api/auth/staff/${user.id}`, { method: "DELETE", credentials: "include", headers: token ? { Authorization: `Bearer ${token}` } : {} });
                            if (res.ok) toast.success("Deleted"); else toast.error("Failed");
                          }}
                          className="touch-target rounded-lg bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-600"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "families" ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-foreground">{copy.onboarding}</h2>
              <button
                onClick={() => (showAddChild ? resetAddChildForm() : setShowAddChild(true))}
                className="touch-target rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                {showAddChild ? "Cancel" : "+ Add Child"}
              </button>
            </div>

            {showAddChild ? (
              <div className="rounded-2xl border border-border bg-muted p-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <input value={childName} onChange={(event) => setChildName(event.target.value)} placeholder={copy.childName} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground" />
                  <label className="block"><span className="mb-1 block text-xs font-medium text-muted-foreground">{copy.dateOfBirth}</span><input type="date" required value={childBirthDate} onChange={(event) => setChildBirthDate(event.target.value)} max={new Date().toISOString().slice(0, 10)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground" /></label>
                  <select value={childDiagnosis} onChange={(event) => setChildDiagnosis(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground">
                    <option value="">{copy.diagnosis}</option>
                    <option value="ASD Level 1">ASD Level 1</option>
                    <option value="ASD Level 2">ASD Level 2</option>
                    <option value="ASD Level 3">ASD Level 3</option>
                    <option value="ADHD">ADHD</option>
                    <option value="ASD + ADHD">ASD + ADHD</option>
                    <option value="Other">{copy.other}</option>
                  </select>
                  <input value={childNotes} onChange={(event) => setChildNotes(event.target.value)} placeholder={copy.summary} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground" />
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-foreground">{copy.avatar}</label>
                    <div className="flex flex-wrap gap-2">
                      {childAvatars.map((entry) => (
                        <button key={entry} onClick={() => setChildAvatar(entry)} className={`rounded-lg p-1 text-2xl transition-colors ${childAvatar === entry ? "bg-primary/20 ring-2 ring-primary" : ""}`}>
                          {entry}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <button onClick={saveChild} className="mt-4 touch-target rounded-lg bg-secondary px-6 py-2 text-sm font-semibold text-secondary-foreground">
                  Save Child
                </button>
              </div>
            ) : null}

            <div className="space-y-4">
              {children.map((child) => (
                <div key={child.id} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{child.avatar}</span>
                    <div>
                      <p className="font-semibold text-foreground">{child.name}</p>
                      <p className="text-xs text-muted-foreground">{child.birthDateConfirmed ? `${copy.age} ${child.age}` : copy.dobNeedsConfirmation}{child.diagnosis ? ` · ${child.diagnosis}` : ""}</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    {child.familyMembers.map((familyMember) => (
                      <div key={familyMember.id} className="rounded-xl border border-border bg-muted p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-foreground">{familyMember.avatar} {familyMember.name} <span className="text-muted-foreground">({familyMember.relationship})</span></p>
                            <p className="text-[11px] text-muted-foreground">{copy.signInLabel}: {familyMember.phoneNumber} · {copy.credentials} {familyMember.credentialStatus}</p>
                            {generatedPasswords[familyMember.id] ? (
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <p className="text-[11px] text-foreground">{copy.tempPasswordLabel}: <span className="font-mono font-semibold">{generatedPasswords[familyMember.id].value}</span></p>
                                <button
                                  type="button"
                                  onClick={() => setGeneratedPasswords((current) => {
                                    const next = { ...current };
                                    delete next[familyMember.id];
                                    return next;
                                  })}
                                  className="text-[11px] font-semibold text-primary underline"
                                >
                                  Hide
                                </button>
                              </div>
                            ) : null}
                            {generatedInvites[familyMember.phoneNumber] ? (
                              <p className="mt-1 text-[11px] text-foreground">{copy.inviteCode}: <span className="font-mono font-semibold">{generatedInvites[familyMember.phoneNumber]}</span></p>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={async () => {
                                const code = await issueFamilyInvite(child.id, familyMember.id);
                                if (code) setGeneratedInvites((current) => ({ ...current, [familyMember.phoneNumber]: code }));
                              }}
                              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Issue Invite
                            </button>
                            <button
                              onClick={async () => {
                                setGeneratedPasswords((current) => {
                                  const next = { ...current };
                                  delete next[familyMember.id];
                                  return next;
                                });
                                const tempPassword = generateTemporaryPassword();
                                try {
                                  const ok = await resetFamilyCredentials(child.id, familyMember.id, tempPassword, true);
                                  if (!ok) {
                                    toast.error("The password could not be reset. Try again.");
                                    return;
                                  }
                                  setGeneratedPasswords((current) => ({ ...current, [familyMember.id]: { value: tempPassword, expiresAt: Date.now() + 60_000 } }));
                                } catch (cause) {
                                  toast.error(cause instanceof Error ? cause.message : "The password could not be reset.");
                                }
                              }}
                              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                            >
                              Reset Password
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {child.familyMembers.length === 0 ? <p className="text-xs text-muted-foreground">{copy.noFamily}</p> : null}
                  </div>

                  {addingFamilyTo === child.id ? (
                    <div className="mt-3 space-y-2 rounded-xl bg-muted p-3">
                      <input value={fmName} onChange={(event) => setFmName(event.target.value)} placeholder={copy.familyName} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground" />
                      <input value={fmPhoneNumber} onChange={(event) => setFmPhoneNumber(event.target.value)} placeholder={copy.phone} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground" />
                      <PasswordInput value={fmPassword} onChange={(event) => setFmPassword(event.target.value)} placeholder={copy.minPassword} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground" />
                      <select value={fmRelationship} onChange={(event) => setFmRelationship(event.target.value as FamilyMember["relationship"])} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
                        <option value="parent">{copy.parent}</option>
                        <option value="sibling">{copy.sibling}</option>
                        <option value="grandparent">{copy.grandparent}</option>
                        <option value="aunt-uncle">{copy.auntUncle}</option>
                        <option value="other">{copy.other}</option>
                      </select>
                      <div className="flex gap-1">
                        {fmAvatars.map((entry) => (
                          <button key={entry} onClick={() => setFmAvatar(entry)} className={`rounded p-0.5 text-lg ${fmAvatar === entry ? "ring-2 ring-primary" : ""}`}>
                            {entry}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleAddFamily(child.id)} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">{copy.createCredentials}</button>
                        <button onClick={resetFamilyForm} className="text-xs text-muted-foreground">{copy.cancel}</button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={() => setAddingFamilyTo(child.id)} className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted">
                      + Add Family Member
                    </button>
                  )}
                </div>
              ))}
              {children.length === 0 ? <p className="text-sm text-muted-foreground">{copy.noChildren}</p> : null}
            </div>

            <section className="rounded-2xl border border-border bg-muted/40 p-4">
              <button
                type="button"
                onClick={toggleArchivedChildren}
                aria-expanded={showArchivedChildren}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <span>
                  <span className="block font-semibold text-foreground">{copy.archived}</span>
                  <span className="text-xs text-muted-foreground">{copy.archivedHelp}</span>
                </span>
                <span className="text-sm font-semibold text-primary">
                  {showArchivedChildren ? "Hide" : "Show"}
                </span>
              </button>

              {showArchivedChildren ? (
                <div className="mt-4 space-y-3">
                  {loadingArchivedChildren ? (
                    <p className="text-sm text-muted-foreground">{copy.loadingArchived}</p>
                  ) : archivedChildren.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{copy.noArchived}</p>
                  ) : archivedChildren.map((child) => (
                    <div key={child.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{child.avatar}</span>
                        <div>
                          <p className="font-semibold text-foreground">{child.name}</p>
                          <p className="text-xs text-muted-foreground">{child.birthDateConfirmed ? `${copy.age} ${child.age}` : copy.dobNeedsConfirmation}{child.diagnosis ? ` · ${child.diagnosis}` : ""}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={restoringChildId === child.id}
                        onClick={() => handleRestoreChild(child.id)}
                        className="touch-target rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {restoringChildId === child.id ? "Restoring..." : "Restore"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          </div>
        ) : null}

        {tab === "content" ? (
          <GameApprovals />
        ) : null}

        {tab === "activity" ? (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-foreground">{copy.therapistActivity}</h2>
            <div className="space-y-2">
              {auditLog.filter((e) => e.actorRole === "therapist").length === 0 ? (
                <p className="text-sm text-muted-foreground">{copy.noTherapistActivity}</p>
              ) : (
                auditLog.filter((e) => e.actorRole === "therapist").map((entry) => (
                  <div key={entry.id} className="rounded-xl border border-border bg-card/60 p-3 text-sm">
                    <p className="font-semibold text-foreground">{entry.action}</p>
                    <p className="text-xs text-muted-foreground">{entry.entityType} · {formatAppDateTime(entry.createdAt, lang)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
        {tab === "settings" ? (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-foreground">{copy.clinicSettings}</h2>
            <div className="rounded-2xl border border-border bg-card/60 p-4">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-foreground">{copy.clinicName}</span>
                <input
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  const API = import.meta.env.VITE_API_URL || "";
                  const token = localStorage.getItem("accessToken");
                  const res = await fetch(`${API}/api/auth/clinic`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
                    body: JSON.stringify({ name: clinicName }),
                  });
                  const data = await res.json();
                  if (res.ok) setClinicMsg(`Saved: ${data.clinic?.name}`);
                  else setClinicMsg(data.error || "Failed");
                }}
                className="touch-target mt-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Save name
              </button>
              {clinicMsg ? <p className="mt-2 text-xs text-muted-foreground">{clinicMsg}</p> : null}
            </div>
            <AdminMfaSettings lang={lang} />
          </div>
        ) : null}
        </div>
      </main>
    </div>
  );
}
