export type InteractionSeverity = "contraindicated" | "major" | "moderate" | "minor" | "safe";

export interface DrugInteractionItem {
  id: string;
  drugA: string;
  drugB: string;
  severity: "contraindicated" | "major" | "moderate" | "minor";
  mechanism: string;
  clinicalEffect: string;
  managementRecommendation: string;
}

export interface PatientMedicationContext {
  ckd?: boolean;
  pregnancy?: boolean;
  diabetes?: boolean;
  allergies?: string;
  age?: number;
}

export interface MedicationInteractionReport {
  newPrescription: string;
  concurrentMedications: string[];
  overallRisk: InteractionSeverity;
  interactions: DrugInteractionItem[];
  patientContraindications: string[];
  aiClinicalSummary: string;
  checkedAt: string;
  source: string;
}

interface KnownDdiRule {
  keywordsA: string[];
  keywordsB: string[];
  labelA: string;
  labelB: string;
  severity: "contraindicated" | "major" | "moderate" | "minor";
  mechanism: string;
  clinicalEffect: string;
  managementRecommendation: string;
}

const KNOWN_DDI_RULES: KnownDdiRule[] = [
  {
    keywordsA: ["meropenem", "imipenem", "ertapenem", "doripenem", "carbapenem"],
    keywordsB: ["valproate", "valproic", "divalproex", "depakote"],
    labelA: "Meropenem (Carbapenem)",
    labelB: "Valproic Acid / Sodium Valproate",
    severity: "contraindicated",
    mechanism: "Inhibition of acylpeptide hydrolase in hepatocytes and increased glucuronidation clearance of valproic acid.",
    clinicalEffect: "Rapid 60–90% reduction in serum valproate concentrations within 24 hours, precipitating breakthrough seizures.",
    managementRecommendation: "Avoid co-administration. Transition anticonvulsant to Levetiracetam or switch antimicrobial class if susceptibility permits.",
  },
  {
    keywordsA: ["linezolid"],
    keywordsB: ["escitalopram", "sertraline", "fluoxetine", "paroxetine", "citalopram", "venlafaxine", "duloxetine", "ssri", "snri", "tramadol", "fentanyl", "maoi"],
    labelA: "Linezolid",
    labelB: "Serotonergic Agent (SSRI/SNRI/Opioid)",
    severity: "contraindicated",
    mechanism: "Reversible non-selective monoamine oxidase (MAO-A/B) inhibition by Linezolid combined with serotonin reuptake blockade.",
    clinicalEffect: "High risk of life-threatening Serotonin Syndrome (hyperthermia, clonus, autonomic instability, agitation).",
    managementRecommendation: "Discontinue serotonergic agent immediately and monitor closely for 24–48h, or substitute Linezolid with Vancomycin/Daptomycin.",
  },
  {
    keywordsA: ["vancomycin"],
    keywordsB: ["piperacillin", "tazobactam", "zosyn", "pip-tazo"],
    labelA: "Vancomycin",
    labelB: "Piperacillin-Tazobactam",
    severity: "major",
    mechanism: "Additive proximal renal tubular oxidative stress and interstitial nephritis.",
    clinicalEffect: "2- to 3-fold increased incidence of Acute Kidney Injury (AKI) compared with Vancomycin + Cefepime or Meropenem.",
    managementRecommendation: "Substitute Piperacillin-Tazobactam with Cefepime or Meropenem for gram-negative coverage, and monitor AUC24/MIC & daily serum creatinine.",
  },
  {
    keywordsA: ["ciprofloxacin", "levofloxacin", "moxifloxacin", "fluoroquinolone"],
    keywordsB: ["warfarin", "acenocoumarol", "coumadin"],
    labelA: "Fluoroquinolone (Ciprofloxacin/Levofloxacin)",
    labelB: "Warfarin",
    severity: "major",
    mechanism: "CYP1A2/CYP2C9 inhibition, displacement from plasma albumin, and reduction of vitamin K-producing gut flora.",
    clinicalEffect: "Marked elevation in INR and prothrombin time with high risk of major hemorrhage.",
    managementRecommendation: "Check baseline INR and recheck within 3–5 days of initiating therapy; reduce Warfarin dose by 15–30% as needed.",
  },
  {
    keywordsA: ["ciprofloxacin", "levofloxacin", "moxifloxacin", "azithromycin", "clarithromycin", "erythromycin"],
    keywordsB: ["amiodarone", "sotalol", "ondansetron", "haloperidol", "quetiapine", "domperidone"],
    labelA: "QT-Prolonging Antimicrobial",
    labelB: "Amiodarone / QT-Prolonging Agent",
    severity: "major",
    mechanism: "Additive blockade of cardiac hERG potassium channels (IKr) delaying ventricular repolarization.",
    clinicalEffect: "Significant QTc prolongation (>500 ms) and risk of Torsades de Pointes ventricular arrhythmia.",
    managementRecommendation: "Obtain baseline and 48h 12-lead ECG, maintain serum K+ > 4.0 mEq/L and Mg2+ > 2.0 mg/dL, or switch to a Beta-Lactam.",
  },
  {
    keywordsA: ["trimethoprim", "sulfamethoxazole", "co-trimoxazole", "tmp-smx", "bactrim"],
    keywordsB: ["methotrexate"],
    labelA: "Trimethoprim-Sulfamethoxazole (TMP-SMX)",
    labelB: "Methotrexate",
    severity: "contraindicated",
    mechanism: "Synergistic dihydrofolate reductase inhibition and competitive renal tubular secretion blockade.",
    clinicalEffect: "Severe pancytopenia, megaloblastic bone marrow suppression, and mucositis.",
    managementRecommendation: "Contraindicated combination. Select an alternative antibiotic class (e.g., Nitrofurantoin, Beta-Lactam, or Fluoroquinolone).",
  },
  {
    keywordsA: ["trimethoprim", "sulfamethoxazole", "co-trimoxazole", "tmp-smx", "bactrim"],
    keywordsB: ["spironolactone", "lisinopril", "ramipril", "enalapril", "losartan", "telmisartan", "valsartan"],
    labelA: "Trimethoprim-Sulfamethoxazole (TMP-SMX)",
    labelB: "ACE Inhibitor / ARB / Spironolactone",
    severity: "major",
    mechanism: "Trimethoprim blocks epithelial sodium channels (ENaC) in the distal nephron (amiloride-like potassium-sparing effect).",
    clinicalEffect: "Life-threatening hyperkalemia, particularly in elderly or CKD patients.",
    managementRecommendation: "Monitor serum potassium within 48–72 hours or choose a non-potassium-sparing antimicrobial.",
  },
  {
    keywordsA: ["amikacin", "gentamicin", "tobramycin", "aminoglycoside", "colistin", "polymyxin"],
    keywordsB: ["furosemide", "torsemide", "lasix", "vancomycin", "cisplatin", "amphotericin"],
    labelA: "Aminoglycoside / Polymyxin (Amikacin/Colistin)",
    labelB: "Nephrotoxic / Loop Diuretic Agent",
    severity: "major",
    mechanism: "Synergistic cochlear hair-cell toxicity and renal tubular accumulation.",
    clinicalEffect: "Irreversible vestibulocochlear ototoxicity and acute tubular necrosis (ATN).",
    managementRecommendation: "Use extended-interval (once-daily) aminoglycoside dosing, monitor trough concentrations, and maintain adequate hydration.",
  },
  {
    keywordsA: ["rifampin", "rifampicin"],
    keywordsB: ["tacrolimus", "cyclosporine", "apixaban", "rivaroxaban", "voriconazole", "fluconazole", "warfarin"],
    labelA: "Rifampin",
    labelB: "CYP3A4 / P-gp Substrate (Tacrolimus/DOAC/Azole)",
    severity: "major",
    mechanism: "Potent nuclear pregnane X receptor (PXR)-mediated induction of hepatic/intestinal CYP3A4, CYP2C9, and P-glycoprotein.",
    clinicalEffect: "Subtherapeutic immunosuppressant, anticoagulant, or antifungal levels leading to graft rejection or thrombosis.",
    managementRecommendation: "Avoid Rifampin if possible, or perform intensive therapeutic drug monitoring with 2–3x dose titration.",
  },
  {
    keywordsA: ["metronidazole"],
    keywordsB: ["warfarin", "lithium", "disulfiram"],
    labelA: "Metronidazole",
    labelB: "Warfarin / Lithium",
    severity: "major",
    mechanism: "Stereoselective inhibition of S-warfarin CYP2C9 metabolism and reduced renal clearance of lithium.",
    clinicalEffect: "Supratherapeutic INR/bleeding risk with Warfarin or acute neuro/nephrotoxicity with Lithium.",
    managementRecommendation: "Reduce Warfarin dose by 25–35% and monitor INR closely within 72 hours.",
  },
  {
    keywordsA: ["ciprofloxacin", "levofloxacin", "doxycycline", "tetracycline"],
    keywordsB: ["calcium", "iron", "ferrous", "magnesium", "aluminum", "antacid", "sucralfate"],
    labelA: "Fluoroquinolone / Tetracycline",
    labelB: "Polyvalent Cation (Calcium/Iron/Antacid)",
    severity: "moderate",
    mechanism: "Chelation of divalent/trivalent metal cations in the gastrointestinal tract forming insoluble complexes.",
    clinicalEffect: "Up to 50–75% reduction in oral antibiotic bioavailability, risking treatment failure.",
    managementRecommendation: "Administer oral antibiotic at least 2 hours before or 6 hours after calcium, iron, or antacid supplements.",
  },
  {
    keywordsA: ["azithromycin", "clarithromycin", "erythromycin"],
    keywordsB: ["atorvastatin", "simvastatin", "lovastatin", "rosuvastatin"],
    labelA: "Macrolide Antibiotic",
    labelB: "HMG-CoA Reductase Inhibitor (Statin)",
    severity: "moderate",
    mechanism: "Inhibition of CYP3A4 and OATP1B1 hepatic uptake transporter increasing systemic statin exposure.",
    clinicalEffect: "Increased risk of myopathy and rhabdomyolysis.",
    managementRecommendation: "Temporarily hold Simvastatin/Atorvastatin during short-course macrolide therapy or monitor CK levels.",
  },
];

function matchesAnyKeyword(drugName: string, keywords: string[]): boolean {
  const norm = drugName.toLowerCase().trim();
  return keywords.some((kw) => norm.includes(kw));
}

/**
 * Pure clinical pharmacology evaluation of a new prescription against a list of
 * concurrent medications and patient-specific risk factors (CKD, pregnancy, allergies).
 */
export function evaluateMedicationInteractions(
  newPrescriptionRaw: string,
  concurrentMedicationsRaw: string[] = [],
  patientContext: PatientMedicationContext = {}
): MedicationInteractionReport {
  const newPrescription = (newPrescriptionRaw || "").trim();
  const concurrentMedications = Array.from(
    new Set(
      (concurrentMedicationsRaw || [])
        .map((m) => String(m || "").trim())
        .filter((m) => m.length > 0 && m.toLowerCase() !== newPrescription.toLowerCase())
    )
  );

  const allDrugs = [newPrescription, ...concurrentMedications].filter(Boolean);
  const interactions: DrugInteractionItem[] = [];
  const seenPairs = new Set<string>();

  // Evaluate pairwise drug-drug interactions across all active drugs
  for (let i = 0; i < allDrugs.length; i++) {
    for (let j = i + 1; j < allDrugs.length; j++) {
      const d1 = allDrugs[i];
      const d2 = allDrugs[j];

      for (const rule of KNOWN_DDI_RULES) {
        const forwardMatch =
          matchesAnyKeyword(d1, rule.keywordsA) && matchesAnyKeyword(d2, rule.keywordsB);
        const reverseMatch =
          matchesAnyKeyword(d1, rule.keywordsB) && matchesAnyKeyword(d2, rule.keywordsA);

        if (forwardMatch || reverseMatch) {
          const drugA = forwardMatch ? d1 : d2;
          const drugB = forwardMatch ? d2 : d1;
          const pairKey = [drugA.toLowerCase(), drugB.toLowerCase()].sort().join("::");
          if (!seenPairs.has(pairKey)) {
            seenPairs.add(pairKey);
            interactions.push({
              id: `ddi-${interactions.length + 1}`,
              drugA,
              drugB,
              severity: rule.severity,
              mechanism: rule.mechanism,
              clinicalEffect: rule.clinicalEffect,
              managementRecommendation: rule.managementRecommendation,
            });
          }
        }
      }

      // Check duplicate class / beta-lactam redundancy if not already matched
      const betaLactams = ["meropenem", "imipenem", "piperacillin", "ceftriaxone", "cefepime", "amoxicillin", "ampicillin"];
      if (
        matchesAnyKeyword(d1, betaLactams) &&
        matchesAnyKeyword(d2, betaLactams) &&
        d1.toLowerCase() !== d2.toLowerCase()
      ) {
        const pairKey = [d1.toLowerCase(), d2.toLowerCase()].sort().join("::");
        if (!seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);
          interactions.push({
            id: `ddi-${interactions.length + 1}`,
            drugA: d1,
            drugB: d2,
            severity: "moderate",
            mechanism: "Redundant dual Beta-Lactam receptor (PBP) binding and potential antagonism via AmpC beta-lactamase induction.",
            clinicalEffect: "Increased neurotoxicity (seizure threshold reduction), C. difficile colitis risk, and unnecessary broad-spectrum selective pressure.",
            managementRecommendation: "Avoid dual beta-lactam therapy unless specifically indicated (e.g. Enterococcus endocarditis or Ceftazidime-Avibactam + Aztreonam for MBL CRE).",
          });
        }
      }
    }
  }

  // Evaluate patient-specific contraindications (CKD, Pregnancy, Allergies)
  const patientContraindications: string[] = [];
  const newLower = newPrescription.toLowerCase();

  if (patientContext.ckd) {
    if (matchesAnyKeyword(newLower, ["amikacin", "gentamicin", "colistin", "vancomycin", "nitrofurantoin", "trimethoprim", "meropenem", "piperacillin", "cefepime", "ciprofloxacin"])) {
      if (newLower.includes("nitrofurantoin")) {
        patientContraindications.push(
          "CKD Alert: Nitrofurantoin is contraindicated when eGFR < 30 mL/min due to inadequate urinary concentrations and peripheral neuropathy risk."
        );
      } else {
        patientContraindications.push(
          `CKD Renal Dosing Alert: ${newPrescription} requires eGFR-guided dose reduction or interval extension in Chronic Kidney Disease.`
        );
      }
    }
  }

  if (patientContext.pregnancy) {
    if (matchesAnyKeyword(newLower, ["ciprofloxacin", "levofloxacin", "doxycycline", "tetracycline", "trimethoprim", "amikacin", "gentamicin"])) {
      patientContraindications.push(
        `Pregnancy Safety Alert: ${newPrescription} carries fetal cartilage/bone or teratogenic risk — prefer Beta-Lactams (Ceftriaxone, Amoxicillin-Clavulanate) or Fosfomycin if susceptible.`
      );
    }
  }

  if (patientContext.allergies && patientContext.allergies.trim()) {
    const allergyLower = patientContext.allergies.toLowerCase();
    if (
      (allergyLower.includes("penicillin") || allergyLower.includes("beta-lactam")) &&
      matchesAnyKeyword(newLower, ["piperacillin", "amoxicillin", "ampicillin", "flucloxacillin", "ceftriaxone", "cefepime", "meropenem"])
    ) {
      patientContraindications.push(
        `Documented Allergy Alert (${patientContext.allergies}): Assess IgE-mediated anaphylaxis history before administering ${newPrescription}.`
      );
    }
  }

  // Sort interactions by severity
  const severityRank: Record<DrugInteractionItem["severity"], number> = {
    contraindicated: 4,
    major: 3,
    moderate: 2,
    minor: 1,
  };
  interactions.sort((a, b) => severityRank[b.severity] - severityRank[a.severity]);

  let overallRisk: InteractionSeverity = "safe";
  if (interactions.some((i) => i.severity === "contraindicated")) {
    overallRisk = "contraindicated";
  } else if (interactions.some((i) => i.severity === "major")) {
    overallRisk = "major";
  } else if (interactions.some((i) => i.severity === "moderate") || patientContraindications.length > 0) {
    overallRisk = "moderate";
  } else if (interactions.some((i) => i.severity === "minor")) {
    overallRisk = "minor";
  }

  const aiClinicalSummary =
    interactions.length > 0
      ? `AI Pharmacovigilance Engine detected ${interactions.length} drug-drug interaction(s) involving ${newPrescription} (${overallRisk.toUpperCase()} risk). Review mechanism and stewardship recommendations below prior to administration.`
      : patientContraindications.length > 0
        ? `No direct drug-drug interactions detected between ${newPrescription} and [${concurrentMedications.join(", ") || "none"}], but ${patientContraindications.length} patient-specific clinical precaution(s) require dose/regimen review.`
        : `No adverse drug-drug interactions detected between ${newPrescription || "selected regimen"} and concurrent therapy (${concurrentMedications.join(", ") || "monotherapy"}). Safe to proceed under standard antimicrobial stewardship monitoring.`;

  return {
    newPrescription,
    concurrentMedications,
    overallRisk,
    interactions,
    patientContraindications,
    aiClinicalSummary,
    checkedAt: new Date().toISOString(),
    source: "Aarogya X AI Pharmacovigilance & DDI Engine",
  };
}
