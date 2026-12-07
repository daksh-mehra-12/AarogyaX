import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPatientPdfData,
  evaluatePatientAmrHighRisk,
  buildCaseHealthSummaryPdfData,
} from "./patient-pdf";

test("buildPatientPdfData formats complete patient demographics, vitals, AMR evaluations, cases, and ADRs", () => {
  const result = buildPatientPdfData({
    id: 7,
    patientId: "PT-0007",
    name: "Aarav Sharma",
    age: 54,
    gender: "Male",
    phone: "+91-9876543210",
    bloodGroup: "O+",
    medicalHistory: "Type 2 Diabetes Mellitus, CKD Stage 2",
    allergies: "Penicillin",
    createdAt: "2026-10-25T10:30:00Z",
    vitals: [
      {
        bloodPressure: "148/94",
        heartRate: 108,
        temperature: 38.6,
        createdAt: "2026-10-26T07:30:00Z",
      },
    ],
    amrRecords: [
      {
        caseId: "AMR-101",
        organism: "Klebsiella pneumoniae",
        sampleType: "Blood",
        infectionType: "BSI",
        resistanceRisk: "High",
        riskScore: 0.84,
        recommendedAntibiotics: ["Meropenem", "Amikacin"],
        avoidAntibiotics: ["Ceftriaxone"],
        rationale: "## Clinical Summary\n**ESBL suspected**",
        createdAt: "2026-10-26T08:00:00Z",
      },
    ],
    cases: [
      {
        id: 12,
        organism: "Klebsiella pneumoniae",
        infectionType: "Bacteremia",
        specimenType: "Blood Culture",
        status: "Active",
        empiricalTherapy: "Meropenem 1g IV q8h",
        createdAt: "2026-10-26T09:00:00Z",
      },
    ],
    adrReports: [
      {
        id: 3,
        suspectedDrug: "Ceftriaxone",
        reactionDescription: "Maculopapular rash",
        severity: "Moderate",
        outcome: "Recovering",
        status: "Under Review",
        createdAt: "2026-10-26T11:00:00Z",
      },
    ],
  });

  assert.equal(result.patientCode, "PT-0007");
  assert.equal(result.patientName, "Aarav Sharma");
  assert.equal(result.age, "54 years");
  assert.equal(result.filename, "AarogyaX-Patient-PT-0007-aarav-sharma.pdf");
  assert.equal(result.vitals.length, 1);
  assert.equal(result.vitals[0].bloodPressure, "148/94");
  assert.ok(result.vitals[0].stabilitySummary.includes("Alert:"));
  assert.equal(result.amrRiskEvaluation.isHighRisk, true);
  assert.equal(result.amrRecords.length, 1);
  assert.equal(result.amrRecords[0].riskScore, "84%");
  assert.equal(result.amrRecords[0].recommendedAntibiotics, "Meropenem, Amikacin");
  assert.equal(result.clinicalCases.length, 1);
  assert.equal(result.adrReports.length, 1);
  assert.equal(result.adrReports[0].suspectedDrug, "Ceftriaxone");
});

test("buildPatientPdfData safely handles missing optional fields and empty history lists", () => {
  const result = buildPatientPdfData({
    id: 1,
    name: "Meera Nair",
  });

  assert.equal(result.patientCode, "PT-0001");
  assert.equal(result.patientName, "Meera Nair");
  assert.equal(result.amrRecords.length, 0);
  assert.equal(result.clinicalCases.length, 0);
  assert.equal(result.adrReports.length, 0);
  assert.equal(result.amrRiskEvaluation.isHighRisk, false);
  assert.equal(result.allergies, "No known drug allergies (NKDA).");
});

test("evaluatePatientAmrHighRisk triggers high-risk alert when latest AMR record has resistant antibiotics or high predicted risk", () => {
  const highRiskEval = evaluatePatientAmrHighRisk({
    id: 2,
    patientId: "PAT-002",
    name: "Rajesh Verma",
    latestAmrRecord: {
      recordId: "AMR-2026-0201",
      organism: "Klebsiella pneumoniae",
      predictedRisk: "high",
      predictedProbability: 0.84,
      susceptibilities: [
        { antibiotic: "Ciprofloxacin", susceptibility: "Resistant (R)" },
        { antibiotic: "Ceftriaxone", susceptibility: "Resistant (R)" },
        { antibiotic: "Meropenem", susceptibility: "Susceptible (S)" },
      ],
    },
  });

  assert.equal(highRiskEval.isHighRisk, true);
  assert.equal(highRiskEval.riskLevel, "critical");
  assert.equal(highRiskEval.organism, "Klebsiella pneumoniae");
  assert.deepEqual(highRiskEval.resistantAntibiotics, ["Ciprofloxacin", "Ceftriaxone"]);
  assert.ok(highRiskEval.criteriaTriggered.length >= 2);

  const lowRiskEval = evaluatePatientAmrHighRisk({
    id: 3,
    patientId: "PAT-003",
    name: "Sunita Rao",
    latestAmrRecord: {
      recordId: "AMR-2026-0301",
      organism: "Escherichia coli",
      predictedRisk: "low",
      predictedProbability: 0.18,
      susceptibilities: [
        { antibiotic: "Nitrofurantoin", susceptibility: "Susceptible (S)" },
        { antibiotic: "Amikacin", susceptibility: "Susceptible (S)" },
      ],
    },
  });

  assert.equal(lowRiskEval.isHighRisk, false);
  assert.equal(lowRiskEval.riskLevel, "low");
  assert.equal(lowRiskEval.resistantAntibiotics.length, 0);
});

test("buildCaseHealthSummaryPdfData summarizes patient demographics, vitals, labs, and AMR prediction", () => {
  const summary = buildCaseHealthSummaryPdfData({
    id: 4,
    caseNumber: "CASE-2026-9001",
    status: "open",
    infectionType: "uti",
    severity: "severe",
    organism: "Klebsiella pneumoniae",
    cultureResult: "Ciprofloxacin: Resistant | Meropenem: Susceptible",
    cbcValue: 15.4,
    crpValue: 48.2,
    procalcitoninValue: 1.9,
    patient: {
      patientId: "PAT-004",
      name: "Vikram Patel",
      age: 62,
      gender: "Male",
      diabetes: true,
      ckd: true,
      vitals: [
        {
          bloodPressure: "144/92",
          heartRate: 104,
          temperature: 38.4,
        },
      ],
    },
    prediction: {
      recommendedDrug: "Meropenem",
      dosage: "1 g IV 8-hourly",
      resistanceRisk: "high",
      resistanceProbability: 0.82,
      alternativeDrugs: ["Amikacin", "Cefepime"],
      rationale: "ESBL risk profile confirmed.",
    },
  });

  assert.equal(summary.caseNumber, "CASE-2026-9001");
  assert.equal(summary.patientName, "Vikram Patel");
  assert.ok(summary.comorbidities.includes("Diabetes Mellitus"));
  assert.ok(summary.latestVitalsSummary.includes("144/92"));
  assert.equal(summary.labSummary.wbc, "15.4 10^9/L");
  assert.equal(summary.prediction?.recommendedDrug, "Meropenem");
  assert.equal(summary.prediction?.resistanceProbability, "82%");
});
