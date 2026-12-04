import { useLanguage } from "@/context/LanguageContext";
import { useState } from "react";
import { Child, ClinicalRatings, TherapyGoalEvidence, useApp } from "@/context/AppContext";
import { motion, AnimatePresence } from "framer-motion";
import { getPersonalizationSummary } from "@/lib/personalization";
import { emptySkillProfile } from "@/lib/skills";
import { buildGoalFromTemplate, goalTemplates } from "@/lib/goalTemplates";
import { toast } from "@/components/ui/sonner";
import { formatAppDateTime } from "@/lib/dateTime";

function splitTags(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function joinTags(values: string[]) {
  return values.join(", ");
}

const ratingLabels: Array<{ key: keyof ClinicalRatings; label: string }> = [
  { key: "communicationSupport", label: "Communication support" },
  { key: "regulationSupport", label: "Regulation support" },
  { key: "transitionSupport", label: "Transition support" },
  { key: "promptDependence", label: "Prompt dependence" },
  { key: "reinforcementResponse", label: "Reinforcement support" },
];

export default function ChildList() {
  const { lang } = useLanguage();
  const t = (en: string, sq: string) => lang === "sq" ? sq : en;
  const { children, removeChild, updateChild, recordClinicalAssessment, addGoal, updateGoalDefinition, addGoalEvidence, listGoalEvidence, updateGoalStatus, assignments, role } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [avatar, setAvatar] = useState("👧");
  const [notes, setNotes] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [preferredStyle, setPreferredStyle] = useState<Child["personalizationProfile"]["preferredStyle"]>("visual");
  const [communicationLevel, setCommunicationLevel] = useState<Child["personalizationProfile"]["communicationLevel"]>("phrases");
  const [reinforcementType, setReinforcementType] = useState<Child["personalizationProfile"]["reinforcementType"]>("social-praise");
  const [promptLevel, setPromptLevel] = useState<Child["personalizationProfile"]["promptLevel"]>("verbal");
  const [transitionDifficulty, setTransitionDifficulty] = useState<Child["personalizationProfile"]["transitionDifficulty"]>("moderate");
  const [interests, setInterests] = useState("");
  const [strengths, setStrengths] = useState("");
  const [supportNeeds, setSupportNeeds] = useState("");
  const [sensoryPreferences, setSensoryPreferences] = useState("");
  const [triggerPatterns, setTriggerPatterns] = useState("");
  const [regulationSupports, setRegulationSupports] = useState("");
  const [communicationSupport, setCommunicationSupport] = useState("3");
  const [regulationSupport, setRegulationSupport] = useState("3");
  const [transitionSupport, setTransitionSupport] = useState("3");
  const [promptDependence, setPromptDependence] = useState("3");
  const [reinforcementResponse, setReinforcementResponse] = useState("3");
  const [confirmClinicalAssessment, setConfirmClinicalAssessment] = useState(false);

  const [goalTemplateByChild, setGoalTemplateByChild] = useState<Record<string, string>>({});
  const [savingGoalForChildId, setSavingGoalForChildId] = useState<string | null>(null);
  const [goalDefinitionDrafts, setGoalDefinitionDrafts] = useState<Record<string, { operationalDefinition: string; measurementMethod: string; baselineDescription: string; successCriteria: string }>>({});
  const [evidenceGoalId, setEvidenceGoalId] = useState<string | null>(null);
  const [goalEvidenceRows, setGoalEvidenceRows] = useState<TherapyGoalEvidence[]>([]);
  const [evidenceType, setEvidenceType] = useState<TherapyGoalEvidence["evidenceType"]>("therapist_observation");
  const [observedAt, setObservedAt] = useState(new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
  const [evidenceSetting, setEvidenceSetting] = useState("");
  const [evidenceMeasure, setEvidenceMeasure] = useState("");
  const [evidenceSummary, setEvidenceSummary] = useState("");
  const [evidenceGameResultId, setEvidenceGameResultId] = useState("");
  const [achievementRationale, setAchievementRationale] = useState("");
  const [achievementEvidenceId, setAchievementEvidenceId] = useState("");

  const avatars = ["👧", "👦", "👶", "🧒"];

  const relationshipLabels: Record<string, string> = {
    parent: "Parent",
    sibling: "Sibling",
    grandparent: "Grandparent",
    "aunt-uncle": "Aunt/Uncle",
    other: "Other",
  };

  const resetChildForm = () => {
    setName("");
    setBirthDate("");
    setAvatar("👧");
    setNotes("");
    setDiagnosis("");
    setPreferredStyle("visual");
    setCommunicationLevel("phrases");
    setReinforcementType("social-praise");
    setPromptLevel("verbal");
    setTransitionDifficulty("moderate");
    setInterests("");
    setStrengths("");
    setSupportNeeds("");
    setSensoryPreferences("");
    setTriggerPatterns("");
    setRegulationSupports("");
    setCommunicationSupport("3");
    setRegulationSupport("3");
    setTransitionSupport("3");
    setPromptDependence("3");
    setReinforcementResponse("3");
    setConfirmClinicalAssessment(false);
    setShowForm(false);
    setEditingChildId(null);
  };

  const saveChild = async () => {
    if (!name.trim()) {
      toast.error("Enter the child's name.");
      return;
    }
    const parsedBirthDate = new Date(`${birthDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !Number.isFinite(parsedBirthDate.getTime()) || parsedBirthDate.toISOString().slice(0, 10) !== birthDate) {
      toast.error("Enter a valid date of birth.");
      return;
    }
    const today = new Date();
    let parsedAge = today.getUTCFullYear() - parsedBirthDate.getUTCFullYear();
    if (today.getUTCMonth() < parsedBirthDate.getUTCMonth() || (today.getUTCMonth() === parsedBirthDate.getUTCMonth() && today.getUTCDate() < parsedBirthDate.getUTCDate())) parsedAge -= 1;
    if (parsedAge < 2 || parsedAge > 18) {
      toast.error("Child must be between 2 and 18 years old.");
      return;
    }
    const existingChild = editingChildId ? children.find((child) => child.id === editingChildId) : undefined;
    const nextRatings: ClinicalRatings = {
      communicationSupport: Number.parseInt(communicationSupport, 10),
      regulationSupport: Number.parseInt(regulationSupport, 10),
      transitionSupport: Number.parseInt(transitionSupport, 10),
      promptDependence: Number.parseInt(promptDependence, 10),
      reinforcementResponse: Number.parseInt(reinforcementResponse, 10),
    };
    const ratingValues = Object.values(nextRatings);
    if (ratingValues.some((value) => Number.isNaN(value) || value < 1 || value > 5)) return;
    const nextHistory = existingChild?.personalizationProfile.clinicalRatingHistory || [];

    const payload: Omit<Child, "id"> = {
      name: name.trim(),
      age: parsedAge,
      birthDate,
      birthDateConfirmed: true,
      avatar,
      notes,
      diagnosis,
      familyMembers: editingChildId ? children.find((child) => child.id === editingChildId)?.familyMembers || [] : [],
      personalizationProfile: {
        preferredStyle,
        communicationLevel,
        reinforcementType,
        promptLevel,
        transitionDifficulty,
        interests: splitTags(interests),
        strengths: splitTags(strengths),
        supportNeeds: splitTags(supportNeeds),
        sensoryPreferences: splitTags(sensoryPreferences),
        triggerPatterns: splitTags(triggerPatterns),
        regulationSupports: splitTags(regulationSupports),
        clinicalRatings: existingChild?.personalizationProfile.clinicalRatings || nextRatings,
        clinicalRatingHistory: nextHistory,
      },
      therapyGoals: editingChildId
        ? existingChild?.therapyGoals || []
        : [
            {
              id: `goal-${Date.now()}`,
              title: "Build confidence with assigned learning games",
              domain: "attention",
              targetLevel: 70,
              status: "active",
              notes: "Starter goal created during onboarding.",
            },
          ],
      skillProfile: editingChildId ? existingChild?.skillProfile || emptySkillProfile() : emptySkillProfile(),
      progressionSettings: editingChildId
        ? existingChild?.progressionSettings || {
            autoAdvance: true,
            approvalRequired: true,
            recommendedDifficulty: "easy",
            maxDifficulty: "hard",
          }
        : {
            autoAdvance: true,
            approvalRequired: true,
            recommendedDifficulty: "easy",
            maxDifficulty: "hard",
          },
    };

    if (!editingChildId) return;

    try {
      await updateChild(editingChildId, payload);
      if (confirmClinicalAssessment) {
        await recordClinicalAssessment(editingChildId, nextRatings);
      }
      resetChildForm();
      toast.success(confirmClinicalAssessment ? "Child profile and clinical assessment saved." : "Child profile saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the child profile.");
    }
  };

  const beginEdit = (child: Child) => {
    setEditingChildId(child.id);
    setConfirmClinicalAssessment(false);
    setShowForm(true);
    setName(child.name);
    setBirthDate(child.birthDateConfirmed ? child.birthDate || "" : "");
    setAvatar(child.avatar);
    setNotes(child.notes);
    setDiagnosis(child.diagnosis || "");
    setPreferredStyle(child.personalizationProfile.preferredStyle);
    setCommunicationLevel(child.personalizationProfile.communicationLevel);
    setReinforcementType(child.personalizationProfile.reinforcementType);
    setPromptLevel(child.personalizationProfile.promptLevel);
    setTransitionDifficulty(child.personalizationProfile.transitionDifficulty);
    setInterests(joinTags(child.personalizationProfile.interests));
    setStrengths(joinTags(child.personalizationProfile.strengths));
    setSupportNeeds(joinTags(child.personalizationProfile.supportNeeds));
    setSensoryPreferences(joinTags(child.personalizationProfile.sensoryPreferences));
    setTriggerPatterns(joinTags(child.personalizationProfile.triggerPatterns));
    setRegulationSupports(joinTags(child.personalizationProfile.regulationSupports));
    setCommunicationSupport(String(child.personalizationProfile.clinicalRatings.communicationSupport));
    setRegulationSupport(String(child.personalizationProfile.clinicalRatings.regulationSupport));
    setTransitionSupport(String(child.personalizationProfile.clinicalRatings.transitionSupport));
    setPromptDependence(String(child.personalizationProfile.clinicalRatings.promptDependence));
    setReinforcementResponse(String(child.personalizationProfile.clinicalRatings.reinforcementResponse));
  };

  const applyGoalTemplate = async (childId: string) => {
    const child = children.find((entry) => entry.id === childId);
    const templateId = goalTemplateByChild[childId];
    const template = goalTemplates.find((entry) => entry.id === templateId);
    if (!child || !template || savingGoalForChildId) return;
    const duplicate = child.therapyGoals.some((goal) => goal.title === template.title && goal.domain === template.domain);
    if (duplicate) {
      toast.error("This goal is already on the child's profile.");
      return;
    }
    const { id: _ignored, ...goal } = buildGoalFromTemplate(template);
    setSavingGoalForChildId(childId);
    try {
      await addGoal(childId, goal);
      toast.success("Goal added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't add the goal.");
    } finally {
      setSavingGoalForChildId(null);
    }
  };

  const saveGoalDefinition = async (goal: Child["therapyGoals"][number]) => {
    const draft = goalDefinitionDrafts[goal.id] || {
      operationalDefinition: goal.operationalDefinition || "",
      measurementMethod: goal.measurementMethod || "",
      baselineDescription: goal.baselineDescription || "",
      successCriteria: goal.successCriteria || "",
    };
    if (Object.values(draft).some((value) => !value.trim())) {
      toast.error("Complete all four goal-definition fields before saving.");
      return;
    }
    try {
      await updateGoalDefinition(goal.id, draft);
      toast.success("Goal definition saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the goal definition.");
    }
  };

  const openGoalEvidence = async (goalId: string) => {
    try {
      const rows = await listGoalEvidence(goalId);
      setGoalEvidenceRows(rows);
      setEvidenceGoalId(goalId);
      setAchievementEvidenceId(rows[0]?.id || "");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't load goal evidence.");
    }
  };

  const saveGoalEvidence = async () => {
    if (!evidenceGoalId || !observedAt || !evidenceSetting.trim() || !evidenceMeasure.trim() || !evidenceSummary.trim() || (evidenceType === "reviewed_activity" && !evidenceGameResultId)) {
      toast.error("Complete the date, setting, measure and observation.");
      return;
    }
    let id: string;
    try {
      id = await addGoalEvidence(evidenceGoalId, {
        evidenceType, observedAt: new Date(observedAt).toISOString(),
        ...(evidenceType === "reviewed_activity" ? { gameResultId: evidenceGameResultId } : {}),
        setting: evidenceSetting.trim(), measure: evidenceMeasure.trim(), summary: evidenceSummary.trim(),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't record goal evidence.");
      return;
    }

    // The write is confirmed. A failed list refresh must not tell the therapist
    // the save failed or encourage a duplicate submission.
    setAchievementEvidenceId(id);
    setEvidenceSetting("");
    setEvidenceMeasure("");
    setEvidenceSummary("");
    setEvidenceGameResultId("");
    try {
      setGoalEvidenceRows(await listGoalEvidence(evidenceGoalId));
      toast.success("Evidence entry recorded.");
    } catch {
      toast.warning("Evidence was saved, but the list could not refresh. Reopen this goal's evidence to view it.");
    }
  };

  const markGoalAchieved = async (childId: string) => {
    if (!evidenceGoalId || !achievementEvidenceId || achievementRationale.trim().length < 10) {
      toast.error("Select supporting evidence and enter a rationale of at least 10 characters.");
      return;
    }
    try {
      await updateGoalStatus(childId, evidenceGoalId, "achieved", achievementRationale.trim(), achievementEvidenceId);
      setAchievementRationale("");
      await openGoalEvidence(evidenceGoalId);
      toast.success("Goal marked achieved with supporting evidence.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update goal status.");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-display text-lg font-bold text-foreground">My Children ({children.length})</h2>
      </div>

      <AnimatePresence>
        {showForm ? (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-6 overflow-hidden rounded-xl bg-muted p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Name"><input value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="Child's name" /></Field>
              <Field label={t("Date of birth", "Data e lindjes")}><input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} max={new Date().toISOString().slice(0, 10)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" required /></Field>
              <Field label="Diagnosis">
                <select value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                  <option value="">{t("Select...", "Zgjedh...")}</option>
                  <option value="ASD Level 1">{t("ASD Level 1", "ASD – Niveli 1")}</option>
                  <option value="ASD Level 2">{t("ASD Level 2", "ASD – Niveli 2")}</option>
                  <option value="ASD Level 3">{t("ASD Level 3", "ASD – Niveli 3")}</option>
                  <option value="ADHD">{t("ADHD", "ADHD")}</option>
                  <option value="ASD + ADHD">{t("ASD + ADHD", "ASD + ADHD")}</option>
                  <option value="Other">{t("Other", "Tjetër")}</option>
                </select>
              </Field>
              <Field label="Preferred Style">
                <select value={preferredStyle} onChange={(event) => setPreferredStyle(event.target.value as Child["personalizationProfile"]["preferredStyle"])} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                  <option value="visual">{t("Visual", "Pamore")}</option>
                  <option value="hands-on">{t("Hands-on", "Praktike")}</option>
                  <option value="verbal">{t("Verbal", "Verbale")}</option>
                  <option value="mixed">{t("Mixed", "E përzier")}</option>
                </select>
              </Field>
              <Field label="Communication Level">
                <select value={communicationLevel} onChange={(event) => setCommunicationLevel(event.target.value as Child["personalizationProfile"]["communicationLevel"])} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                  <option value="emerging">{t("Emerging", "Në zhvillim")}</option>
                  <option value="gestures">{t("Gestures", "Gjeste")}</option>
                  <option value="single-words">{t("Single words", "Fjalë të vetme")}</option>
                  <option value="phrases">{t("Phrases", "Fraza")}</option>
                  <option value="conversational">{t("Conversational", "Bisedore")}</option>
                </select>
              </Field>
              <Field label="Reinforcement Type">
                <select value={reinforcementType} onChange={(event) => setReinforcementType(event.target.value as Child["personalizationProfile"]["reinforcementType"])} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                  <option value="visual-praise">{t("Visual praise", "Lavdërim pamor")}</option>
                  <option value="tokens">{t("Tokens", "Shpërblime simbolike")}</option>
                  <option value="movement-breaks">{t("Movement breaks", "Pushime për lëvizje")}</option>
                  <option value="preferred-items">{t("Preferred items", "Sende të preferuara")}</option>
                  <option value="social-praise">{t("Social praise", "Lavdërim shoqëror")}</option>
                </select>
              </Field>
              <Field label="Prompt Level">
                <select value={promptLevel} onChange={(event) => setPromptLevel(event.target.value as Child["personalizationProfile"]["promptLevel"])} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                  <option value="full-physical">{t("Full physical", "Ndihmë e plotë fizike")}</option>
                  <option value="partial-physical">{t("Partial physical", "Ndihmë e pjesshme fizike")}</option>
                  <option value="modeling">{t("Modeling", "Demonstrim")}</option>
                  <option value="gestural">{t("Gestural", "Me gjeste")}</option>
                  <option value="verbal">{t("Verbal", "Verbale")}</option>
                  <option value="independent">{t("Independent", "I pavarur")}</option>
                </select>
              </Field>
              <Field label="Transition Difficulty">
                <select value={transitionDifficulty} onChange={(event) => setTransitionDifficulty(event.target.value as Child["personalizationProfile"]["transitionDifficulty"])} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                  <option value="low">{t("Low", "I ulët")}</option>
                  <option value="moderate">{t("Moderate", "Mesatar")}</option>
                  <option value="high">{t("High", "I lartë")}</option>
                </select>
              </Field>
              <div>
                <label className="mb-1 block text-sm font-semibold text-foreground">{t("Avatar", "Avatari")}</label>
                <div className="flex flex-wrap gap-2">
                  {avatars.map((entry) => (
                    <button key={entry} onClick={() => setAvatar(entry)} className={`rounded-lg p-1 text-2xl transition-colors ${avatar === entry ? "bg-primary/20 ring-2 ring-primary" : ""}`}>
                      {entry}
                    </button>
                  ))}
                </div>
              </div>
              <Field label="Summary">
                <input value={notes} onChange={(event) => setNotes(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="Loves visuals, benefits from structure..." />
              </Field>
              <Field label="Interests"><input value={interests} onChange={(event) => setInterests(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="animals, colors, cars" /></Field>
              <Field label="Strengths"><input value={strengths} onChange={(event) => setStrengths(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="visual matching, sequencing" /></Field>
              <Field label="Support Needs"><input value={supportNeeds} onChange={(event) => setSupportNeeds(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="short instructions, predictable transitions" /></Field>
              <Field label="Sensory Preferences"><input value={sensoryPreferences} onChange={(event) => setSensoryPreferences(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="low noise, movement breaks" /></Field>
              <Field label="Trigger Patterns"><input value={triggerPatterns} onChange={(event) => setTriggerPatterns(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="task ending, waiting, too much noise" /></Field>
              <Field label="Regulation Supports"><input value={regulationSupports} onChange={(event) => setRegulationSupports(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground" placeholder="deep breaths, first-then, movement break" /></Field>
            </div>
            <div className="mt-4 rounded-xl border border-border bg-card p-4">
              <p className="text-sm font-semibold text-foreground">{t("Therapist-entered support ratings", "Vlerësimet e mbështetjes nga terapisti")}</p>
              <p className="mt-1 text-xs text-muted-foreground">Internal planning context only — not a standardized or validated assessment. Agree on observable rating anchors with participating therapists before comparing ratings over time.</p>
              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
                <Field label="Communication">
                  <select value={communicationSupport} onChange={(event) => setCommunicationSupport(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                    {[1, 2, 3, 4, 5].map((value) => <option key={`communication-${value}`} value={value}>{value}</option>)}
                  </select>
                </Field>
                <Field label="Regulation">
                  <select value={regulationSupport} onChange={(event) => setRegulationSupport(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                    {[1, 2, 3, 4, 5].map((value) => <option key={`regulation-${value}`} value={value}>{value}</option>)}
                  </select>
                </Field>
                <Field label="Transitions">
                  <select value={transitionSupport} onChange={(event) => setTransitionSupport(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                    {[1, 2, 3, 4, 5].map((value) => <option key={`transition-${value}`} value={value}>{value}</option>)}
                  </select>
                </Field>
                <Field label="Prompting">
                  <select value={promptDependence} onChange={(event) => setPromptDependence(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                    {[1, 2, 3, 4, 5].map((value) => <option key={`prompt-${value}`} value={value}>{value}</option>)}
                  </select>
                </Field>
                <Field label="Reinforcement">
                  <select value={reinforcementResponse} onChange={(event) => setReinforcementResponse(event.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-foreground">
                    {[1, 2, 3, 4, 5].map((value) => <option key={`reinforcement-${value}`} value={value}>{value}</option>)}
                  </select>
                </Field>
              </div>
              <label className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={confirmClinicalAssessment}
                  onChange={(event) => setConfirmClinicalAssessment(event.target.checked)}
                  className="mt-0.5"
                />
                <span>I reviewed these five ratings and confirm they reflect the child's current support needs. Saving this confirmation records a dated staff rating review under my account.</span>
              </label>
            </div>
            <button onClick={saveChild} className="mt-4 touch-target rounded-lg bg-secondary px-6 py-2 text-sm font-semibold text-secondary-foreground">
              {editingChildId ? "Save Changes" : "Save Child"}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {children.map((child) => {
          const childAssignments = assignments.filter((assignment) => assignment.childId === child.id);
          const pending = childAssignments.filter((assignment) => assignment.status === "pending").length;
          const completed = childAssignments.filter((assignment) => assignment.status === "completed").length;
          const homeworkCount = childAssignments.filter((assignment) => assignment.type === "homework").length;
          const classworkCount = childAssignments.filter((assignment) => assignment.type === "classwork").length;
          const personalization = getPersonalizationSummary(child, assignments);
          const verifiedAssessmentCount = child.personalizationProfile.clinicalRatingHistory.filter((entry) => Boolean(entry.recordedBy)).length;

          return (
            <motion.div key={child.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-4xl">{child.avatar}</span>
                  <div>
                    <h3 className="font-display font-bold text-foreground">{child.name}</h3>
                    <p className="text-sm text-muted-foreground">{child.birthDateConfirmed ? `Age ${child.age}` : t("Date of birth needs confirmation", "Duhet konfirmuar data e lindjes")}</p>
                    {child.diagnosis ? <p className="text-xs font-semibold text-primary">{child.diagnosis}</p> : null}
                  </div>
                </div>
                <button onClick={() => beginEdit(child)} className="text-xs font-semibold text-primary hover:underline">{t("Edit", "Ndrysho")}</button>
              </div>

              {child.notes ? <p className="mb-3 text-sm italic text-muted-foreground">"{child.notes}"</p> : null}

              <div className="mb-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-accent/20 px-2 py-1 text-accent-foreground">{pending} pending</span>
                <span className="rounded-full bg-secondary/20 px-2 py-1 text-foreground">{completed} completed</span>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-foreground">📝 {homeworkCount}</span>
                <span className="rounded-full bg-primary/10 px-2 py-1 text-foreground">🏥 {classworkCount}</span>
              </div>

              <details className="mb-3 rounded-xl border border-border bg-card px-3">
                <summary className="touch-target cursor-pointer py-3 text-sm font-semibold text-foreground">{t("Clinical profile & goals", "Profili klinik dhe qëllimet")} · {child.therapyGoals.length}</summary>
                <div className="space-y-3 pb-3">
                <div className="rounded-xl bg-muted p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t("Personalization Profile", "Profili i personalizimit")}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">Learns best with {child.personalizationProfile.preferredStyle} supports</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                  <p>Communication: {child.personalizationProfile.communicationLevel}</p>
                  <p>Reinforcement: {child.personalizationProfile.reinforcementType.replace("-", " ")}</p>
                  <p>Prompt level: {child.personalizationProfile.promptLevel.replace("-", " ")}</p>
                  <p>Transitions: {child.personalizationProfile.transitionDifficulty}</p>
                </div>
                <TagRow label="Interests" values={child.personalizationProfile.interests} />
                <TagRow label="Strengths" values={child.personalizationProfile.strengths} />
                <TagRow label="Needs" values={child.personalizationProfile.supportNeeds} />
                <TagRow label="Sensory" values={child.personalizationProfile.sensoryPreferences} />
                <TagRow label="Triggers" values={child.personalizationProfile.triggerPatterns} />
                <TagRow label="Regulation" values={child.personalizationProfile.regulationSupports} />
                <div className="mt-3 rounded-lg bg-card p-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("Therapist support ratings", "Vlerësimet e mbështetjes nga terapisti")}</p>
                  {verifiedAssessmentCount > 0 ? (
                    <div className="mt-2 grid grid-cols-1 gap-1 text-[11px] text-muted-foreground">
                      {ratingLabels.map(({ key, label }) => (
                        <p key={`${child.id}-${key}`}>
                          {label}: {child.personalizationProfile.clinicalRatings[key]}/5
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] text-muted-foreground">{t("Not assessed. Default values are not shown as clinical observations.", "Nuk është vlerësuar. Vlerat fillestare nuk paraqiten si vëzhgime klinike.")}</p>
                  )}
                  <p className="mt-2 text-[10px] text-muted-foreground">
                    {verifiedAssessmentCount} staff-confirmed rating review{verifiedAssessmentCount === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="mb-3 rounded-xl bg-muted p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t("Progression", "Përparimi")}</p>
                <p className="mt-1 text-sm font-semibold text-foreground capitalize">
                  {personalization.readiness.supportNeed === "unknown"
                    ? `Provisional starting difficulty: ${personalization.recommendedDifficulty}`
                    : `${personalization.progressionStage} stage - suggested difficulty: ${personalization.recommendedDifficulty}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {personalization.completedGamesCount > 0
                    ? `Average activity score ${personalization.avgScore}% across ${personalization.completedGamesCount} accepted results`
                    : "No accepted activity results yet; progression has not been informed by reviewed play data."}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Active goals: {child.therapyGoals.filter((goal) => goal.status === "active").map((goal) => goal.domain).join(", ") || "none yet"}
                </p>
              </div>

              <div className="mb-3 rounded-xl bg-muted p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t("Goal Templates", "Modelet e qëllimeve")}</p>
                <div className="mt-2 flex gap-2">
                  <select
                    value={goalTemplateByChild[child.id] || ""}
                    onChange={(event) => setGoalTemplateByChild((current) => ({ ...current, [child.id]: event.target.value }))}
                    className="flex-1 rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground"
                  >
                    <option value="">{t("Choose a template...", "Zgjedh një model...")}</option>
                    {goalTemplates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.title}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => void applyGoalTemplate(child.id)} disabled={savingGoalForChildId !== null} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60">
                    {savingGoalForChildId === child.id ? "Saving…" : "Add Goal"}
                  </button>
                </div>
                <div className="mt-3 space-y-3">
                  {child.therapyGoals.map((goal) => {
                    const draft = goalDefinitionDrafts[goal.id] || {
                      operationalDefinition: goal.operationalDefinition || "",
                      measurementMethod: goal.measurementMethod || "",
                      baselineDescription: goal.baselineDescription || "",
                      successCriteria: goal.successCriteria || "",
                    };
                    return (
                      <div key={goal.id} className="rounded-lg border border-border bg-card p-3">
                        <p className="text-xs font-semibold text-foreground">{goal.title} ({goal.domain})</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">Status: {goal.status} · Target level {goal.targetLevel} is a planning field, not an observed outcome.</p>
                        <div className="mt-2 grid grid-cols-1 gap-2">
                          {([
                            ["operationalDefinition", "Observable definition"],
                            ["measurementMethod", "How it will be measured"],
                            ["baselineDescription", "Baseline (record what is known)"],
                            ["successCriteria", "Success criteria"],
                          ] as const).map(([key, label]) => (
                            <label key={key} className="text-[10px] font-medium text-muted-foreground">
                              {label}
                              <textarea value={draft[key]} onChange={(event) => setGoalDefinitionDrafts((current) => ({ ...current, [goal.id]: { ...draft, [key]: event.target.value } }))} rows={2} maxLength={2000} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" placeholder="Not recorded yet" />
                            </label>
                          ))}
                          <button onClick={() => saveGoalDefinition(goal)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground">{t("Save goal definition", "Ruaj përkufizimin e qëllimit")}</button>
                          <button onClick={() => openGoalEvidence(goal.id)} className="rounded-lg bg-primary/10 px-3 py-2 text-xs font-semibold text-foreground">{t("View / record evidence", "Shiko / regjistro dëshmi")}</button>
                        </div>
                        {!goal.operationalDefinition || !goal.measurementMethod || !goal.baselineDescription || !goal.successCriteria ? <p className="mt-2 text-[10px] text-muted-foreground">{t("Legacy / incomplete definition. Missing fields are not inferred from past activity.", "Përkufizim i vjetër ose jo i plotë. Fushat që mungojnë nuk nxirren nga aktivitetet e kaluara.")}</p> : null}
                        {evidenceGoalId === goal.id ? (
                          <div className="mt-3 space-y-2 border-t border-border pt-3">
                            <p className="text-xs font-semibold text-foreground">{t("Evidence history", "Historiku i dëshmive")}</p>
                            {goalEvidenceRows.map((entry) => (
                              <label key={entry.id} className="flex gap-2 rounded-md bg-muted p-2 text-[10px] text-foreground">
                                <input type="radio" name={`achievement-evidence-${goal.id}`} checked={achievementEvidenceId === entry.id} onChange={() => setAchievementEvidenceId(entry.id)} />
                                <span><strong>{entry.evidenceType.replace(/_/g, " ")}</strong> · observed {formatAppDateTime(entry.observedAt, lang)}<br />Recorded {entry.createdAt ? formatAppDateTime(entry.createdAt, lang) : t("date unavailable", "data e padisponueshme")} by {entry.actorRole || "clinic staff"}{entry.gameResultId ? ` · linked accepted result: ${entry.linkedGameId || "activity"}${typeof entry.linkedGameScore === "number" ? ` (score ${entry.linkedGameScore})` : ""}${entry.linkedGameCompletedAt ? ` at ${formatAppDateTime(entry.linkedGameCompletedAt, lang)}` : ""}` : ""}<br />{entry.measure} · {entry.setting}<br />{entry.summary}</span>
                              </label>
                            ))}
                            {goalEvidenceRows.length === 0 ? <p className="text-[10px] text-muted-foreground">{t("No evidence recorded yet.", "Ende nuk ka dëshmi të regjistruara.")}</p> : null}
                            <p className="pt-2 text-[10px] font-semibold text-foreground">{t("Add an evidence entry", "Shto një dëshmi")}</p>
                            <select value={evidenceType} onChange={(event) => setEvidenceType(event.target.value as TherapyGoalEvidence["evidenceType"])} className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground">
                              <option value="therapist_observation">{t("Therapist observation", "Vëzhgim i terapistit")}</option>
                              <option value="caregiver_report">{t("Caregiver report (recorded by staff)", "Raport i familjarit (i regjistruar nga stafi)")}</option>
                              <option value="reviewed_activity">{t("Reviewed app activity (accepted result)", "Aktivitet i shqyrtuar në aplikacion (rezultat i pranuar)")}</option>
                              <option value="other">{t("Other source", "Burim tjetër")}</option>
                            </select>
                            {evidenceType === "reviewed_activity" ? (
                              <select value={evidenceGameResultId} onChange={(event) => setEvidenceGameResultId(event.target.value)} className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground">
                                <option value="">{t("Select accepted activity result", "Zgjedh rezultatin e pranuar të aktivitetit")}</option>
                                {assignments.filter((assignment) => assignment.childId === child.id).flatMap((assignment) => assignment.results.filter((result) => result.id && result.reviewStatus === "accepted").map((result) => ({ assignment, result }))).map(({ assignment, result }) => (
                                  <option key={result.id} value={result.id}>{result.gameId} · {formatAppDateTime(result.completedAt, lang)} · score {result.score} · {assignment.type}</option>
                                ))}
                              </select>
                            ) : null}
                            <input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)} className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                            <input value={evidenceSetting} onChange={(event) => setEvidenceSetting(event.target.value)} maxLength={160} placeholder="Setting / context (e.g. clinic, home routine)" className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                            <input value={evidenceMeasure} onChange={(event) => setEvidenceMeasure(event.target.value)} maxLength={240} placeholder="Measure (e.g. 4 of 5 opportunities; prompt level)" className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                            <textarea value={evidenceSummary} onChange={(event) => setEvidenceSummary(event.target.value)} maxLength={2000} rows={3} placeholder="What was observed or reported? Include relevant support/context." className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                            <button onClick={saveGoalEvidence} className="w-full rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground">{t("Record evidence", "Regjistro dëshminë")}</button>
                            {goal.status !== "achieved" ? (
                              <div className="space-y-2 border-t border-border pt-2">
                                <p className="text-xs font-semibold text-foreground">{t("Mark goal achieved", "Shënoje qëllimin si të arritur")}</p>
                                <textarea value={achievementRationale} onChange={(event) => setAchievementRationale(event.target.value)} maxLength={2000} rows={2} placeholder="Therapist rationale (minimum 10 characters)" className="w-full rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground" />
                                <button disabled={!achievementEvidenceId || achievementRationale.trim().length < 10} onClick={() => markGoalAchieved(child.id)} className="w-full rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{t("Mark achieved using selected evidence", "Shënoje si të arritur duke përdorur dëshminë e zgjedhur")}</button>
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                  {child.therapyGoals.length === 0 ? <p className="text-xs text-muted-foreground">{t("No goals recorded yet.", "Ende nuk ka qëllime të regjistruara.")}</p> : null}
                </div>
              </div>

              </div>
              </details>

              <details className="border-t border-border pt-3">
                <summary className="touch-target cursor-pointer py-2 text-xs font-semibold text-foreground">{t("Family access", "Qasja e familjes")} · {child.familyMembers.length}</summary>
                <div className="space-y-1">
                  {child.familyMembers.map((familyMember) => (
                    <div key={familyMember.id} className="rounded-lg bg-muted px-2 py-1 text-xs">
                      <span>
                        {familyMember.avatar} {familyMember.name} <span className="text-muted-foreground">({relationshipLabels[familyMember.relationship]})</span>
                      </span>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Sign in: {familyMember.phoneNumber} · credentials {familyMember.credentialStatus}
                      </p>
                    </div>
                  ))}
                  {child.familyMembers.length === 0 ? <p className="text-xs text-muted-foreground">{t("No family members added", "Nuk është shtuar asnjë anëtar i familjes")}</p> : null}
                </div>
              </details>

              {role === "admin" ? (
                <button onClick={() => removeChild(child.id)} className="mt-3 text-xs text-destructive hover:underline">
                  Remove Child
                </button>
              ) : null}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-semibold text-foreground">{label}</label>
      {children}
    </div>
  );
}

function TagRow({ label, values }: { label: string; values: string[] }) {
  if (values.length === 0) return null;

  return (
    <div className="mt-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {values.map((value) => (
          <span key={`${label}-${value}`} className="rounded-full bg-card px-2 py-1 text-[10px] text-foreground">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}
