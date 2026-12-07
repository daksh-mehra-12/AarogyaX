import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Plus,
  X,
  Sparkles,
  Loader2,
  Pill,
} from "lucide-react";
import {
  evaluateMedicationInteractions,
  MedicationInteractionReport,
  PatientMedicationContext,
} from "@/lib/medication-interactions";

const COMMON_PRESCRIPTIONS = [
  "Meropenem",
  "Vancomycin",
  "Piperacillin-Tazobactam",
  "Ciprofloxacin",
  "Linezolid",
  "Trimethoprim-Sulfamethoxazole",
  "Amikacin",
  "Ceftriaxone",
  "Azithromycin",
  "Metronidazole",
  "Rifampin",
];

const COMMON_CONCURRENT_DRUGS = [
  "Valproic Acid",
  "Piperacillin-Tazobactam",
  "Warfarin",
  "Escitalopram (SSRI)",
  "Furosemide",
  "Methotrexate",
  "Amiodarone",
  "Tacrolimus",
  "Atorvastatin",
];

export interface MedicationInteractionCheckerProps {
  initialPrescription?: string;
  initialConcurrentMedications?: string[];
  patientContext?: PatientMedicationContext;
  onPrescriptionChecked?: (report: MedicationInteractionReport) => void;
}

export function MedicationInteractionChecker({
  initialPrescription = "Meropenem",
  initialConcurrentMedications = ["Valproic Acid"],
  patientContext = {},
  onPrescriptionChecked,
}: MedicationInteractionCheckerProps) {
  const [newPrescription, setNewPrescription] = React.useState(initialPrescription);
  const [concurrentInput, setConcurrentInput] = React.useState("");
  const [concurrentMeds, setConcurrentMeds] = React.useState<string[]>(
    initialConcurrentMedications.filter(Boolean)
  );
  const [isCheckingAi, setIsCheckingAi] = React.useState(false);
  const [aiEnrichedNote, setAiEnrichedNote] = React.useState<string | null>(null);
  const [aiSource, setAiSource] = React.useState<string | null>(null);

  // Sync if initialPrescription changes (e.g. when case loads)
  React.useEffect(() => {
    if (initialPrescription && initialPrescription.trim()) {
      setNewPrescription(initialPrescription.trim());
    }
  }, [initialPrescription]);

  const report = React.useMemo(
    () =>
      evaluateMedicationInteractions(newPrescription, concurrentMeds, patientContext),
    [newPrescription, concurrentMeds, patientContext]
  );

  const handleAddConcurrentMed = (drugName?: string) => {
    const target = (drugName ?? concurrentInput).trim();
    if (!target) return;
    if (!concurrentMeds.some((m) => m.toLowerCase() === target.toLowerCase())) {
      setConcurrentMeds((prev) => [...prev, target]);
    }
    if (!drugName) setConcurrentInput("");
    setAiEnrichedNote(null);
  };

  const handleRemoveConcurrentMed = (drugName: string) => {
    setConcurrentMeds((prev) => prev.filter((m) => m !== drugName));
    setAiEnrichedNote(null);
  };

  const handleRunAiInteractionCheck = async () => {
    const trimmedRx = newPrescription.trim();
    if (!trimmedRx) return;
    setIsCheckingAi(true);
    try {
      const token = localStorage.getItem("aarogya_token");
      const res = await fetch("/api/ai/drug-interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          newPrescription: trimmedRx,
          concurrentMedications: concurrentMeds,
          ckd: Boolean(patientContext.ckd),
          pregnancy: Boolean(patientContext.pregnancy),
          diabetes: Boolean(patientContext.diabetes),
          allergies: patientContext.allergies || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.aiSummary) {
          setAiEnrichedNote(String(data.aiSummary));
        }
        if (data?.source) {
          setAiSource(String(data.source));
        }
      }
      if (onPrescriptionChecked) {
        onPrescriptionChecked(report);
      }
    } catch {
      // Fallback to local pharmacovigilance report seamlessly
    } finally {
      setIsCheckingAi(false);
    }
  };

  const riskBadgeStyle =
    report.overallRisk === "contraindicated"
      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40"
      : report.overallRisk === "major"
        ? "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/40"
        : report.overallRisk === "moderate"
          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40"
          : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40";

  return (
    <Card
      data-testid="medication-interaction-checker"
      className="border-border shadow-xs"
    >
      <CardHeader className="bg-muted/20 border-b border-border/60 pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Pill className="h-4 w-4 text-primary" />
              AI Medication Interaction Checker (DDI &amp; Pharmacovigilance)
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Flags potential adverse drug-drug interactions and patient-specific contraindications when adding a new prescription
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            data-testid="interaction-overall-risk-badge"
            className={`text-xs font-bold uppercase px-2.5 py-1 ${riskBadgeStyle}`}
          >
            {report.overallRisk === "safe"
              ? "No Adverse Interactions"
              : `${report.overallRisk} Interaction Risk`}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-5 space-y-4 text-xs">
        {/* Prescription & Concurrent Medications Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* New Prescription */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              New Prescription to Check
            </label>
            <div className="flex gap-2">
              <Input
                data-testid="new-prescription-input"
                value={newPrescription}
                onChange={(e) => {
                  setNewPrescription(e.target.value);
                  setAiEnrichedNote(null);
                }}
                placeholder="Enter antibiotic or drug name (e.g. Meropenem, Vancomycin)..."
                className="h-9 text-xs flex-1"
              />
              <Button
                type="button"
                size="sm"
                onClick={handleRunAiInteractionCheck}
                disabled={isCheckingAi || !newPrescription.trim()}
                data-testid="add-prescription-check-btn"
                className="h-9 px-3 text-xs font-bold gap-1.5 shrink-0"
              >
                {isCheckingAi ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" /> Check Prescription
                  </>
                )}
              </Button>
            </div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {COMMON_PRESCRIPTIONS.map((rx) => (
                <button
                  key={rx}
                  type="button"
                  onClick={() => {
                    setNewPrescription(rx);
                    setAiEnrichedNote(null);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                    newPrescription.toLowerCase() === rx.toLowerCase()
                      ? "bg-primary text-primary-foreground border-primary font-semibold"
                      : "bg-muted/40 text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  {rx}
                </button>
              ))}
            </div>
          </div>

          {/* Concurrent / Active Medications */}
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Concurrent / Baseline Medications ({concurrentMeds.length})
            </label>
            <div className="flex gap-2">
              <Input
                data-testid="concurrent-medication-input"
                value={concurrentInput}
                onChange={(e) => setConcurrentInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddConcurrentMed();
                  }
                }}
                placeholder="Add concurrent drug (e.g. Valproic Acid, Warfarin)..."
                className="h-9 text-xs flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAddConcurrentMed()}
                data-testid="add-concurrent-medication-btn"
                className="h-9 px-3 text-xs font-semibold shrink-0"
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add
              </Button>
            </div>

            {/* Active Concurrent Meds List */}
            <div className="flex flex-wrap gap-1.5 min-h-[26px]">
              {concurrentMeds.length === 0 ? (
                <span className="text-[11px] text-muted-foreground italic">
                  No concurrent medications selected — click a medication below to test interactions.
                </span>
              ) : (
                concurrentMeds.map((med) => (
                  <span
                    key={med}
                    data-testid="concurrent-med-tag"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/30 text-primary font-semibold text-[11px]"
                  >
                    {med}
                    <button
                      type="button"
                      onClick={() => handleRemoveConcurrentMed(med)}
                      aria-label={`Remove ${med}`}
                      className="hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {/* Quick-Add Concurrent Drug Chips */}
            <div className="flex flex-wrap gap-1 pt-0.5">
              {COMMON_CONCURRENT_DRUGS.map((drug) => {
                const isAdded = concurrentMeds.some(
                  (m) => m.toLowerCase() === drug.toLowerCase()
                );
                return (
                  <button
                    key={drug}
                    type="button"
                    onClick={() =>
                      isAdded ? handleRemoveConcurrentMed(drug) : handleAddConcurrentMed(drug)
                    }
                    className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                      isAdded
                        ? "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/40 font-semibold"
                        : "bg-muted/30 text-muted-foreground border-border/70 hover:text-foreground"
                    }`}
                  >
                    {isAdded ? `✓ ${drug}` : `+ ${drug}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* AI Clinical Summary Banner */}
        <div
          data-testid="interaction-ai-summary"
          className={`p-3.5 rounded-lg border flex items-start gap-2.5 ${
            report.overallRisk === "contraindicated" || report.overallRisk === "major"
              ? "border-rose-500/40 bg-rose-500/[0.06]"
              : report.overallRisk === "moderate"
                ? "border-amber-500/40 bg-amber-500/[0.06]"
                : "border-emerald-500/30 bg-emerald-500/[0.05]"
          }`}
        >
          {report.overallRisk === "contraindicated" || report.overallRisk === "major" ? (
            <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
          ) : report.overallRisk === "moderate" ? (
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-foreground">
                AI Pharmacovigilance Screening: {newPrescription || "None"}
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                {aiSource || report.source}
              </span>
            </div>
            <p className="text-foreground/90 leading-relaxed">
              {aiEnrichedNote || report.aiClinicalSummary}
            </p>
          </div>
        </div>

        {/* Flagged Drug-Drug Interactions */}
        {report.interactions.length > 0 && (
          <div className="space-y-2.5" data-testid="flagged-interactions-list">
            {report.interactions.map((item) => {
              const isContra = item.severity === "contraindicated";
              const isMajor = item.severity === "major";
              return (
                <div
                  key={item.id}
                  data-testid="drug-interaction-alert"
                  className={`p-3.5 rounded-lg border space-y-1.5 ${
                    isContra
                      ? "border-rose-500/50 bg-rose-500/[0.07]"
                      : isMajor
                        ? "border-orange-500/40 bg-orange-500/[0.06]"
                        : "border-amber-500/40 bg-amber-500/[0.05]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground text-xs">
                        {item.drugA} + {item.drugB}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold uppercase ${
                        isContra
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40"
                          : isMajor
                            ? "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/40"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40"
                      }`}
                    >
                      {item.severity} Interaction
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    <strong className="text-foreground">Mechanism:</strong> {item.mechanism}
                  </p>
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                    <strong>Adverse Clinical Effect:</strong> {item.clinicalEffect}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    <strong>Stewardship Management:</strong> {item.managementRecommendation}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Patient-Specific Contraindications */}
        {report.patientContraindications.length > 0 && (
          <div className="space-y-1.5" data-testid="patient-contraindications-list">
            {report.patientContraindications.map((warning, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-start gap-2 text-[11px]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-500" />
                <span>{warning}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
