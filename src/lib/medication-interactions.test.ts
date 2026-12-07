import test from "node:test";
import assert from "node:assert/strict";
import { evaluateMedicationInteractions } from "./medication-interactions";

test("evaluateMedicationInteractions flags contraindicated Meropenem + Valproic Acid interaction", () => {
  const report = evaluateMedicationInteractions("Meropenem", ["Valproic Acid", "Paracetamol"]);
  assert.equal(report.overallRisk, "contraindicated");
  assert.equal(report.interactions.length, 1);
  assert.equal(report.interactions[0].severity, "contraindicated");
  assert.ok(report.interactions[0].clinicalEffect.toLowerCase().includes("seizure"));
});

test("evaluateMedicationInteractions flags major Vancomycin + Piperacillin-Tazobactam nephrotoxicity interaction", () => {
  const report = evaluateMedicationInteractions("Vancomycin", ["Piperacillin-Tazobactam"], {
    ckd: true,
  });
  assert.equal(report.overallRisk, "major");
  assert.equal(report.interactions.length, 1);
  assert.equal(report.interactions[0].severity, "major");
  assert.ok(report.interactions[0].clinicalEffect.includes("Acute Kidney Injury"));
  assert.ok(report.patientContraindications.length >= 1);
});

test("evaluateMedicationInteractions reports safe when no adverse drug-drug interactions exist", () => {
  const report = evaluateMedicationInteractions("Fosfomycin", ["Pantoprazole"]);
  assert.equal(report.overallRisk, "safe");
  assert.equal(report.interactions.length, 0);
  assert.equal(report.patientContraindications.length, 0);
});
