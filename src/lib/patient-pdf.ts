import { jsPDF } from "jspdf";
import { getLogoBase64 } from "./pdf-logo";
import { evaluatePatientVitals } from "./patient-vitals";

export interface PatientAmrRiskEvaluation {
  isHighRisk: boolean;
  riskLevel: "critical" | "high" | "moderate" | "low" | "none";
  organism: string | null;
  recordId: string | null;
  resistantAntibiotics: string[];
  criteriaTriggered: string[];
  summaryLabel: string;
}

const PRIORITY_AMR_PATHOGENS = [
  "klebsiella pneumoniae",
  "acinetobacter baumannii",
  "pseudomonas aeruginosa",
  "staphylococcus aureus",
  "mrsa",
  "enterococcus faecium",
  "escherichia coli",
  "e. coli",
];

/**
 * Pure function that evaluates a patient's latest AMR record (or latest clinical case)
 * for specific high-risk AMR criteria:
 *  1. Predicted AMR resistance risk is 'high' or 'critical' (or probability >= 60%).
 *  2. Confirmed antibiotic resistance ('Resistant (R)' / 'Resistant') in latest susceptibility panel.
 *  3. Priority ESKAPE / WHO critical pathogen isolated with ICU/severe status or drug resistance.
 */
export function evaluatePatientAmrHighRisk(rawPatient: Record<string, any> | null | undefined): PatientAmrRiskEvaluation {
  if (!rawPatient || typeof rawPatient !== "object") {
    return {
      isHighRisk: false,
      riskLevel: "none",
      organism: null,
      recordId: null,
      resistantAntibiotics: [],
      criteriaTriggered: [],
      summaryLabel: "No AMR Record",
    };
  }

  const amrRecords = Array.isArray(rawPatient.amrRecords) ? rawPatient.amrRecords : [];
  const latestAmr = rawPatient.latestAmrRecord || amrRecords[0] || null;
  const cases = Array.isArray(rawPatient.cases) ? rawPatient.cases : [];
  const latestCase = rawPatient.latestCase || cases[0] || null;

  if (!latestAmr && !latestCase) {
    return {
      isHighRisk: false,
      riskLevel: "none",
      organism: null,
      recordId: null,
      resistantAntibiotics: [],
      criteriaTriggered: [],
      summaryLabel: "No AMR Record",
    };
  }

  const criteriaTriggered: string[] = [];
  const resistantAntibiotics: string[] = [];

  // Extract from latest AMR record first, fallback to latest case
  const recordId: string | null =
    latestAmr?.recordId || latestAmr?.caseId || latestCase?.caseNumber || null;
  const organism: string | null =
    latestAmr?.organism || latestCase?.organism || null;

  const rawRiskStr = String(
    latestAmr?.predictedRisk ||
      latestAmr?.resistanceRisk ||
      latestCase?.prediction?.resistanceRisk ||
      ""
  )
    .trim()
    .toLowerCase();

  const rawProbVal =
    latestAmr?.predictedProbability ??
    latestAmr?.riskScore ??
    latestCase?.prediction?.resistanceProbability ??
    null;

  let probPercent: number | null = null;
  if (rawProbVal !== null && rawProbVal !== undefined && !Number.isNaN(Number(rawProbVal))) {
    const num = Number(rawProbVal);
    probPercent = Math.round(num <= 1 ? num * 100 : num);
  }

  // Check susceptibility panel in latest AMR record
  if (Array.isArray(latestAmr?.susceptibilities)) {
    for (const s of latestAmr.susceptibilities) {
      const status = String(s?.susceptibility || "").trim().toLowerCase();
      const drug = String(s?.antibiotic || "").trim();
      if (drug && (status.startsWith("resistant") || status === "r")) {
        if (!resistantAntibiotics.includes(drug)) {
          resistantAntibiotics.push(drug);
        }
      }
    }
  }

  if (Array.isArray(latestAmr?.avoidAntibiotics)) {
    for (const drug of latestAmr.avoidAntibiotics) {
      const d = String(drug || "").trim();
      if (d && !resistantAntibiotics.includes(d)) {
        resistantAntibiotics.push(d);
      }
    }
  }

  // Also check cultureResult sensitivity notes on latestCase if no AMR record susceptibilities
  if (resistantAntibiotics.length === 0 && typeof latestCase?.cultureResult === "string") {
    const matches = latestCase.cultureResult.match(/([A-Za-z0-9/-]+):\s*Resistant/gi);
    if (matches) {
      for (const m of matches) {
        const drug = m.split(":")[0]?.trim();
        if (drug && !resistantAntibiotics.includes(drug)) {
          resistantAntibiotics.push(drug);
        }
      }
    }
  }

  // Criterion 1: High or Critical predicted resistance risk / probability >= 60%
  if (rawRiskStr === "critical" || (probPercent !== null && probPercent >= 80)) {
    criteriaTriggered.push(
      `Critical AMR Risk${probPercent !== null ? ` (${probPercent}%)` : ""}`
    );
  } else if (rawRiskStr === "high" || (probPercent !== null && probPercent >= 60)) {
    criteriaTriggered.push(
      `High AMR Risk${probPercent !== null ? ` (${probPercent}%)` : ""}`
    );
  }

  // Criterion 2: Confirmed resistant antibiotic markers in latest susceptibility test
  if (resistantAntibiotics.length >= 2) {
    criteriaTriggered.push(
      `Multi-Drug Resistant (${resistantAntibiotics.slice(0, 2).join(", ")} R)`
    );
  } else if (resistantAntibiotics.length === 1) {
    criteriaTriggered.push(`Resistant to ${resistantAntibiotics[0]} (R)`);
  }

  // Criterion 3: Priority pathogen with ICU / severe presentation
  const orgLower = (organism || "").toLowerCase();
  const isPriorityPathogen = PRIORITY_AMR_PATHOGENS.some((p) => orgLower.includes(p));
  const isSevereOrIcu =
    Boolean(latestCase?.icuStatus) ||
    String(latestCase?.severity || "").toLowerCase() === "severe" ||
    String(latestAmr?.infectionOrigin || "").toLowerCase() === "hospital_acquired";

  if (isPriorityPathogen && (isSevereOrIcu || resistantAntibiotics.length > 0 || rawRiskStr === "high" || rawRiskStr === "critical")) {
    const cleanOrg = organism || "Priority Pathogen";
    if (!criteriaTriggered.some((c) => c.toLowerCase().includes(cleanOrg.toLowerCase()))) {
      criteriaTriggered.push(`Pathogen: ${cleanOrg}`);
    }
  }

  const isHighRisk =
    rawRiskStr === "critical" ||
    rawRiskStr === "high" ||
    (probPercent !== null && probPercent >= 60) ||
    resistantAntibiotics.length > 0;

  let riskLevel: PatientAmrRiskEvaluation["riskLevel"] = "low";
  if (rawRiskStr === "critical" || (probPercent !== null && probPercent >= 80) || resistantAntibiotics.length >= 2) {
    riskLevel = "critical";
  } else if (isHighRisk) {
    riskLevel = "high";
  } else if (rawRiskStr === "medium" || rawRiskStr === "moderate" || (probPercent !== null && probPercent >= 40)) {
    riskLevel = "moderate";
  }

  const summaryLabel = isHighRisk
    ? criteriaTriggered.slice(0, 2).join(" • ") || "High-Risk AMR Alert"
    : organism
      ? `${organism} (Low Risk)`
      : "Standard AMR Risk";

  return {
    isHighRisk,
    riskLevel,
    organism,
    recordId,
    resistantAntibiotics,
    criteriaTriggered,
    summaryLabel,
  };
}

export interface PatientPdfData {
  patientCode: string;
  patientName: string;
  age: string;
  gender: string;
  phone?: string;
  email?: string;
  address?: string;
  weight: string;
  region: string;
  bloodGroup: string;
  diabetes: boolean;
  ckd: boolean;
  pregnancy: boolean;
  immunocompromised: boolean;
  medicalHistory: string;
  allergies: string;
  registeredDate: string;
  filename: string;
  amrRiskEvaluation: PatientAmrRiskEvaluation;
  vitals: Array<{
    bloodPressure: string;
    heartRate: number;
    temperature: number;
    recordedAt: string;
    stabilitySummary: string;
  }>;
  amrRecords: Array<{
    caseId: string;
    organism: string;
    sampleType: string;
    infectionType: string;
    resistanceRisk: string;
    riskScore: string;
    recommendedAntibiotics: string;
    avoidAntibiotics: string;
    susceptibilitiesSummary?: string;
    rationale: string;
    createdAt: string;
  }>;
  clinicalCases: Array<{
    id: string;
    organism: string;
    infectionType: string;
    specimenType: string;
    status: string;
    empiricalTherapy: string;
    createdAt: string;
  }>;
  adrReports: Array<{
    id: string;
    suspectedDrug: string;
    reactionDescription: string;
    severity: string;
    outcome: string;
    status: string;
    createdAt: string;
  }>;
}

export function buildPatientPdfData(rawPatient: Record<string, any>): PatientPdfData {
  const id = rawPatient?.id ?? "0";
  const patientCode = String(rawPatient?.patientId || `PT-${String(id).padStart(4, "0")}`);
  const patientName = String(rawPatient?.name || "Unknown Patient").trim();
  const safeSlug =
    patientName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "patient";

  const formatDate = (val: unknown): string => {
    if (!val) return "N/A";
    const d = new Date(String(val));
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toISOString().split("T")[0];
  };

  const toListString = (val: unknown): string => {
    if (Array.isArray(val)) return val.filter(Boolean).join(", ") || "None specified";
    if (typeof val === "string" && val.trim()) return val.trim();
    return "None specified";
  };

  // Map Patient Vitals
  const rawVitals = Array.isArray(rawPatient?.vitals) ? rawPatient.vitals : [];
  const vitals = rawVitals.map((v: Record<string, any>) => {
    const bp = String(v?.bloodPressure || "120/80");
    const hr = Number(v?.heartRate || 76);
    const temp = Number(v?.temperature || 37.0);
    const evalState = evaluatePatientVitals({
      bloodPressure: bp,
      heartRate: hr,
      temperature: temp,
    });
    const abnormalReasons: string[] = [];
    if (evalState.bp.isAbnormal) abnormalReasons.push(evalState.bp.statusLabel);
    if (evalState.hr.isAbnormal) abnormalReasons.push(evalState.hr.statusLabel);
    if (evalState.temp.isAbnormal) abnormalReasons.push(evalState.temp.statusLabel);
    return {
      bloodPressure: bp,
      heartRate: hr,
      temperature: Number(temp.toFixed(1)),
      recordedAt: formatDate(v?.createdAt),
      stabilitySummary: evalState.hasInstability
        ? `Alert: ${abnormalReasons.join(", ")}`
        : "Clinically Stable",
    };
  });

  // Map AMR Records (handles real backend AMR records + legacy shape)
  const rawAmr = Array.isArray(rawPatient?.amrRecords) ? rawPatient.amrRecords : [];
  const amrRecords = rawAmr.map((rec: Record<string, any>, idx: number) => {
    const caseId = String(rec?.recordId || rec?.caseId || `AMR-${idx + 1}`);
    const organism = String(rec?.organism || "Unspecified Organism");
    const sampleType = String(rec?.specimenType || rec?.sampleType || "Clinical Sample").replace("_", " ");
    const infectionType = String(rec?.infectionType || "Infection");
    const resistanceRisk = String(rec?.predictedRisk || rec?.resistanceRisk || "Standard");

    // Format risk score
    let riskScore = "N/A";
    const rawScore = rec?.riskScore ?? rec?.predictedProbability;
    if (rawScore !== undefined && rawScore !== null) {
      const num = Number(rawScore);
      riskScore = `${Math.round(num <= 1 ? num * 100 : num)}%`;
    }

    // Recommended antibiotics
    let recommendedAntibiotics = "Monitoring / Standard care";
    if (rec?.recommendedDrug) {
      recommendedAntibiotics = String(rec.recommendedDrug);
    } else if (rec?.recommendedAntibiotics) {
      recommendedAntibiotics = toListString(rec.recommendedAntibiotics);
    }

    // Avoid / resistant antibiotics
    let avoidAntibiotics = "None flagged";
    if (Array.isArray(rec?.susceptibilities) && rec.susceptibilities.length > 0) {
      const resistantList = rec.susceptibilities
        .filter((s: any) => String(s.susceptibility || "").toLowerCase().startsWith("resistant"))
        .map((s: any) => s.antibiotic);
      if (resistantList.length > 0) {
        avoidAntibiotics = resistantList.join(", ");
      }
    } else if (rec?.avoidAntibiotics) {
      avoidAntibiotics = toListString(rec.avoidAntibiotics);
    }

    // Susceptibilities summary
    let susceptibilitiesSummary: string | undefined;
    if (Array.isArray(rec?.susceptibilities) && rec.susceptibilities.length > 0) {
      susceptibilitiesSummary = rec.susceptibilities
        .map((s: any) => `${s.antibiotic}: ${s.susceptibility}`)
        .join(" | ");
    }

    const rationale = String(rec?.rationale || rec?.laboratoryNotes || "Microbiological culture and sensitivity profile on record.").replace(
      /[#*_`]/g,
      ""
    );
    const createdAt = formatDate(rec?.collectionDate || rec?.createdAt);

    return {
      caseId,
      organism,
      sampleType,
      infectionType,
      resistanceRisk,
      riskScore,
      recommendedAntibiotics,
      avoidAntibiotics,
      susceptibilitiesSummary,
      rationale,
      createdAt,
    };
  });

  const rawCases = Array.isArray(rawPatient?.cases) ? rawPatient.cases : [];
  const clinicalCases = rawCases.map((c: Record<string, any>, idx: number) => ({
    id: String(c?.caseNumber || c?.id || idx + 1),
    organism: String(c?.organism || "Pending culture"),
    infectionType: String(c?.infectionType || "Clinical").toUpperCase(),
    specimenType: String(c?.specimenType || "Standard").replace("_", " "),
    status: String(c?.status || "Active").toUpperCase(),
    empiricalTherapy: String(c?.prediction?.recommendedDrug || c?.empiricalTherapy || "Standard protocol"),
    createdAt: formatDate(c?.createdAt),
  }));

  const rawAdr = Array.isArray(rawPatient?.adrReports) ? rawPatient.adrReports : [];
  const adrReports = rawAdr.map((a: Record<string, any>, idx: number) => ({
    id: String(a?.reportNumber || a?.id || idx + 1),
    suspectedDrug: String(a?.suspectedDrug || a?.drugName || "Unspecified Drug"),
    reactionDescription: String(a?.reactionDescription || a?.reactionType || "Adverse reaction logged"),
    severity: String(a?.severity || "Moderate").toUpperCase(),
    outcome: String(a?.outcome || "Recovering"),
    status: String(a?.status || "Submitted"),
    createdAt: formatDate(a?.createdAt),
  }));

  const diabetes = Boolean(rawPatient?.diabetes);
  const ckd = Boolean(rawPatient?.ckd);
  const pregnancy = Boolean(rawPatient?.pregnancy);
  const immunocompromised = Boolean(rawPatient?.immunocompromised);

  // Compute realistic medical history from risk factors if not explicitly provided
  let medicalHistory = rawPatient?.medicalHistory;
  if (!medicalHistory) {
    const risks = [];
    if (diabetes) risks.push("Type 2 Diabetes Mellitus");
    if (ckd) risks.push("Chronic Kidney Disease (CKD)");
    if (pregnancy) risks.push("Active Pregnancy");
    if (immunocompromised) risks.push("Immunocompromised State");

    medicalHistory =
      risks.length > 0
        ? risks.join(", ")
        : "No chronic comorbid risk factors documented.";
  }

  const allergies = String(rawPatient?.allergies || "No known drug allergies (NKDA).");
  const amrRiskEvaluation = evaluatePatientAmrHighRisk(rawPatient);

  return {
    patientCode,
    patientName,
    age: rawPatient?.age !== undefined && rawPatient?.age !== null ? `${rawPatient.age} years` : "N/A",
    gender: String(rawPatient?.gender || "Unspecified"),
    weight: rawPatient?.weight ? `${rawPatient.weight} kg` : "N/A",
    region: String(rawPatient?.region || "General"),
    bloodGroup: String(rawPatient?.bloodGroup || "O+"),
    diabetes,
    ckd,
    pregnancy,
    immunocompromised,
    medicalHistory,
    allergies,
    registeredDate: formatDate(rawPatient?.createdAt),
    filename: `AarogyaX-Patient-${patientCode}-${safeSlug}.pdf`,
    amrRiskEvaluation,
    vitals,
    amrRecords,
    clinicalCases,
    adrReports,
  };
}

export async function exportPatientHistoryToPdf(
  rawPatient: Record<string, any>
): Promise<{ filename: string; data: PatientPdfData }> {
  const data = buildPatientPdfData(rawPatient);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      y = 16;
    }
  };

  // Top Header Banner
  doc.setFillColor(13, 148, 136); // Teal
  doc.rect(0, 0, pageWidth, 28, "F");

  const logoBase64 = await getLogoBase64();
  if (logoBase64) {
    try {
      doc.addImage(logoBase64, "JPEG", margin, 5, 18, 18);
    } catch {
      // Fallback
    }
  }

  const titleX = logoBase64 ? margin + 22 : margin;
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("AAROGYA X — PATIENT HEALTH SUMMARY & CLINICAL DOSSIER", titleX, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    `Patient ID: ${data.patientCode}  |  Generated: ${new Date().toLocaleString("en-IN")}  |  Antimicrobial Surveillance`,
    titleX,
    19
  );

  y = 35;

  // High-Risk AMR Alert Banner if triggered
  if (data.amrRiskEvaluation.isHighRisk) {
    ensureSpace(14);
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(239, 68, 68);
    doc.roundedRect(margin, y, contentWidth, 11, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(185, 28, 28);
    doc.text(
      `HIGH-RISK AMR ALERT (${data.amrRiskEvaluation.riskLevel.toUpperCase()}): ${data.amrRiskEvaluation.criteriaTriggered.join(" | ")}`,
      margin + 3,
      y + 7
    );
    y += 15;
  }

  // Section Helper
  const drawSectionHeader = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(240, 253, 250);
    doc.setDrawColor(153, 246, 228);
    doc.roundedRect(margin, y, contentWidth, 7.5, 1.5, 1.5, "FD");
    doc.setTextColor(15, 118, 110);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(title.toUpperCase(), margin + 3, y + 5.2);
    y += 11;
  };

  // 1. Demographics & Clinical Profile
  drawSectionHeader("1. Patient Demographics & Baseline Clinical Data");

  const drawRow = (l1: string, v1: string, l2: string, v2: string) => {
    ensureSpace(6.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${l1}:`, margin, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(v1, margin + 30, y);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(`${l2}:`, margin + contentWidth / 2, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(v2, margin + contentWidth / 2 + 30, y);
    y += 6;
  };

  drawRow("Full Name", data.patientName, "Record ID", data.patientCode);
  drawRow("Age / Gender", `${data.age} / ${data.gender}`, "Weight", data.weight);
  drawRow("Blood Group", data.bloodGroup, "Region / Ward", data.region);
  drawRow("Registered Date", data.registeredDate, "Surveillance Node", "Aarogya X Network");

  // Clinical Risk Matrix Row
  ensureSpace(14);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 10, 1, 1, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text("Clinical Risk Factors:", margin + 3, y + 6.5);

  const riskBadges = [
    `Diabetes: ${data.diabetes ? "POSITIVE" : "Negative"}`,
    `CKD: ${data.ckd ? "POSITIVE" : "Negative"}`,
    `Pregnancy: ${data.pregnancy ? "POSITIVE" : "Negative"}`,
    `Immunocompromised: ${data.immunocompromised ? "POSITIVE" : "Negative"}`,
  ].join("   |   ");

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(riskBadges, margin + 42, y + 6.5);
  y += 14;

  ensureSpace(12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Comorbidities & Clinical Notes:", margin, y);
  y += 4.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const medLines = doc.splitTextToSize(data.medicalHistory, contentWidth);
  doc.text(medLines, margin, y);
  y += medLines.length * 4.5 + 4;

  // 2. Patient Vitals Summary
  drawSectionHeader(`2. Patient Vital Signs & Clinical Stability (${data.vitals.length})`);
  if (data.vitals.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("No bedside vital signs logged in registry yet.", margin, y);
    y += 7;
  } else {
    data.vitals.slice(0, 5).forEach((v, idx) => {
      ensureSpace(7);
      doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${idx === 0 ? "Latest" : `#${idx + 1}`} (${v.recordedAt}): BP ${v.bloodPressure} mmHg  |  HR ${v.heartRate} bpm  |  Temp ${v.temperature.toFixed(1)} °C  —  ${v.stabilitySummary}`,
        margin + 2,
        y
      );
      y += 5.5;
    });
    y += 2;
  }

  // 3. AMR Surveillance History
  drawSectionHeader(`3. Antimicrobial Resistance (AMR) Laboratory Records (${data.amrRecords.length})`);
  if (data.amrRecords.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("No AMR laboratory records recorded for this patient yet.", margin, y);
    y += 8;
  } else {
    data.amrRecords.forEach((rec, index) => {
      ensureSpace(24);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${index + 1}. [${rec.caseId}] Pathogen: ${rec.organism} — Risk: ${rec.resistanceRisk.toUpperCase()} (${rec.riskScore}) | Date: ${rec.createdAt}`,
        margin,
        y
      );
      y += 4.5;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(`• Specimen: ${rec.sampleType} | Recommended Regimen: ${rec.recommendedAntibiotics}`, margin + 3, y);
      y += 4.2;
      doc.text(`• Resistant Markers / Avoid: ${rec.avoidAntibiotics}`, margin + 3, y);
      y += 4.2;

      if (rec.susceptibilitiesSummary) {
        doc.text(`• Susceptibility Panel: ${rec.susceptibilitiesSummary}`, margin + 3, y);
        y += 4.2;
      }
      y += 3;
    });
  }

  // 4. Clinical Cases
  if (data.clinicalCases.length > 0) {
    drawSectionHeader(`4. Hospital Clinical Cases (${data.clinicalCases.length})`);
    data.clinicalCases.forEach((c) => {
      ensureSpace(12);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`• Case #${c.id}: ${c.infectionType} (${c.specimenType}) — Status: ${c.status}`, margin + 3, y);
      y += 4.5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`  Pathogen: ${c.organism} | Targeted Therapy: ${c.empiricalTherapy} | Logged: ${c.createdAt}`, margin + 3, y);
      y += 5.5;
    });
  }

  // 5. Pharmacovigilance / ADRs
  if (data.adrReports.length > 0) {
    drawSectionHeader(`5. Pharmacovigilance Adverse Drug Reactions (${data.adrReports.length})`);
    data.adrReports.forEach((adr) => {
      ensureSpace(12);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(185, 28, 28);
      doc.text(`• ADR #${adr.id} — Suspected Drug: ${adr.suspectedDrug} (${adr.severity})`, margin + 3, y);
      y += 4.5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text(`  Reaction: ${adr.reactionDescription} | Outcome: ${adr.outcome} | Date: ${adr.createdAt}`, margin + 3, y);
      y += 5.5;
    });
  }

  // Footer & Page Numbers
  const totalPages = doc.internal.pages.length - 1;
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Aarogya X Healthcare System  |  Patient Health Summary: ${data.patientCode}  |  Page ${i} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: "center" }
    );
  }

  doc.save(data.filename);
  return { filename: data.filename, data };
}

export interface CaseHealthSummaryPdfData {
  caseNumber: string;
  status: string;
  infectionType: string;
  severity: string;
  organism: string;
  cultureResult: string;
  patientName: string;
  patientCode: string;
  ageGender: string;
  comorbidities: string;
  latestVitalsSummary: string;
  labSummary: {
    wbc: string;
    crp: string;
    procalcitonin: string;
  };
  prediction?: {
    recommendedDrug: string;
    dosage: string;
    resistanceRisk: string;
    resistanceProbability: string;
    alternativeDrugs: string;
    rationale: string;
  };
  filename: string;
}

export function buildCaseHealthSummaryPdfData(rawCase: Record<string, any>): CaseHealthSummaryPdfData {
  const caseNumber = String(rawCase?.caseNumber || `CASE-${rawCase?.id ?? 1}`);
  const patient = rawCase?.patient || {};
  const patientName = String(patient?.name || "Clinical Inpatient");
  const patientCode = String(patient?.patientId || "N/A");
  const ageGender = `${patient?.age ?? "N/A"} yrs / ${patient?.gender || "Unspecified"}`;

  const risks: string[] = [];
  if (patient?.diabetes) risks.push("Diabetes Mellitus");
  if (patient?.ckd) risks.push("Chronic Kidney Disease (CKD)");
  if (patient?.pregnancy) risks.push("Pregnancy");
  if (patient?.immunocompromised) risks.push("Immunocompromised");
  const comorbidities = risks.length > 0 ? risks.join(", ") : "None documented";

  const vitalsList = Array.isArray(patient?.vitals) ? patient.vitals : [];
  let latestVitalsSummary = "No bedside vitals logged in current encounter";
  if (vitalsList.length > 0) {
    const v = vitalsList[0];
    latestVitalsSummary = `BP ${v.bloodPressure || "120/80"} mmHg | HR ${v.heartRate ?? 76} bpm | Temp ${Number(v.temperature ?? 37.0).toFixed(1)} °C`;
  }

  const labSummary = {
    wbc: rawCase?.cbcValue !== undefined && rawCase?.cbcValue !== null ? `${rawCase.cbcValue} 10^9/L` : "Not ordered",
    crp: rawCase?.crpValue !== undefined && rawCase?.crpValue !== null ? `${rawCase.crpValue} mg/L` : "Not ordered",
    procalcitonin:
      rawCase?.procalcitoninValue !== undefined && rawCase?.procalcitoninValue !== null
        ? `${rawCase.procalcitoninValue} ng/mL`
        : "Not ordered",
  };

  let prediction: CaseHealthSummaryPdfData["prediction"];
  if (rawCase?.prediction) {
    const p = rawCase.prediction;
    const prob = Number(p.resistanceProbability ?? 0);
    prediction = {
      recommendedDrug: String(p.recommendedDrug || "Standard Care"),
      dosage: String(p.dosage || "Adjust per renal function and local antibiogram"),
      resistanceRisk: String(p.resistanceRisk || "medium").toUpperCase(),
      resistanceProbability: `${Math.round(prob <= 1 ? prob * 100 : prob)}%`,
      alternativeDrugs: Array.isArray(p.alternativeDrugs) && p.alternativeDrugs.length > 0
        ? p.alternativeDrugs.join(", ")
        : "None specified",
      rationale: String(p.rationale || "").replace(/[#*_`]/g, ""),
    };
  }

  return {
    caseNumber,
    status: String(rawCase?.status || "open").toUpperCase(),
    infectionType: String(rawCase?.infectionType || "general").toUpperCase(),
    severity: String(rawCase?.severity || "moderate").toUpperCase(),
    organism: String(rawCase?.organism || "Pending culture / Unspecified"),
    cultureResult: String(rawCase?.cultureResult || "Pending sensitivity confirmation"),
    patientName,
    patientCode,
    ageGender,
    comorbidities,
    latestVitalsSummary,
    labSummary,
    prediction,
    filename: `AarogyaX-Case-${caseNumber}-Health-Summary.pdf`,
  };
}

export async function exportCaseHealthSummaryToPdf(
  rawCase: Record<string, any>
): Promise<{ filename: string; data: CaseHealthSummaryPdfData }> {
  const data = buildCaseHealthSummaryPdfData(rawCase);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210;
  const M = 14;
  const CW = W - M * 2;
  const logoBase64 = await getLogoBase64();

  // Header Banner
  doc.setFillColor(13, 148, 136);
  doc.rect(0, 0, W, 28, "F");

  let titleX = M;
  if (logoBase64) {
    try {
      doc.addImage(logoBase64, "JPEG", M, 4, 20, 20);
      titleX = M + 24;
    } catch {
      // Fallback
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("AAROGYA X — PATIENT HEALTH & CLINICAL CASE REPORT", titleX, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Case #${data.caseNumber}  |  Patient: ${data.patientName} (${data.patientCode})`, titleX, 17);
  doc.text(`Generated on: ${new Date().toLocaleString("en-IN")}`, titleX, 23);

  let y = 34;

  // Section 1: Patient Health Summary
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.roundedRect(M, y, CW, 7.5, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 118, 110);
  doc.text("1. PATIENT HEALTH SUMMARY & BEDSIDE VITALS", M + 3, y + 5.2);
  y += 11;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`• Patient Name: ${data.patientName} (${data.patientCode})  |  Age / Gender: ${data.ageGender}`, M + 2, y);
  y += 5;
  doc.text(`• Comorbidities & Risk Profile: ${data.comorbidities}`, M + 2, y);
  y += 5;
  doc.text(`• Latest Recorded Bedside Vitals: ${data.latestVitalsSummary}`, M + 2, y);
  y += 5;
  doc.text(
    `• Inflammatory & Sepsis Labs: WBC: ${data.labSummary.wbc}  |  CRP: ${data.labSummary.crp}  |  Procalcitonin: ${data.labSummary.procalcitonin}`,
    M + 2,
    y
  );
  y += 8;

  // Section 2: Clinical Case & Microbiology
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(153, 246, 228);
  doc.roundedRect(M, y, CW, 7.5, 1.5, 1.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 118, 110);
  doc.text("2. INFECTION PRESENTATION & MICROBIOLOGY", M + 3, y + 5.2);
  y += 11;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`• Infection Type: ${data.infectionType}  |  Severity: ${data.severity}  |  Case Status: ${data.status}`, M + 2, y);
  y += 5;
  doc.text(`• Isolated Organism: ${data.organism}`, M + 2, y);
  y += 5;
  const cultLines = doc.splitTextToSize(`• Culture & Sensitivity Profile: ${data.cultureResult}`, CW - 4);
  doc.text(cultLines, M + 2, y);
  y += cultLines.length * 4.5 + 4;

  // Section 3: AI AMR Prediction & Stewardship
  if (data.prediction) {
    doc.setFillColor(240, 253, 250);
    doc.setDrawColor(153, 246, 228);
    doc.roundedRect(M, y, CW, 7.5, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 118, 110);
    doc.text("3. AMR AI PREDICTION & STEWARDSHIP RECOMMENDATION", M + 3, y + 5.2);
    y += 11;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(`• Primary Recommended Regimen: ${data.prediction.recommendedDrug}`, M + 2, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`• Recommended Dosage: ${data.prediction.dosage}`, M + 2, y);
    y += 5;
    doc.text(
      `• Predicted Resistance Risk: ${data.prediction.resistanceRisk} (${data.prediction.resistanceProbability})  |  Alternatives: ${data.prediction.alternativeDrugs}`,
      M + 2,
      y
    );
    y += 5.5;

    if (data.prediction.rationale) {
      const ratLines = doc.splitTextToSize(`• Clinical Rationale: ${data.prediction.rationale}`, CW - 4);
      doc.text(ratLines, M + 2, y);
      y += ratLines.length * 4.2 + 4;
    }
  }

  // Footer
  const pageH = doc.internal.pageSize.getHeight();
  doc.setDrawColor(203, 213, 225);
  doc.line(M, pageH - 11, W - M, pageH - 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Aarogya X Decision Support System  |  Case #${data.caseNumber} (${data.patientCode})  |  Confidential Clinical Health Summary`,
    W / 2,
    pageH - 6,
    { align: "center" }
  );

  doc.save(data.filename);
  return { filename: data.filename, data };
}
