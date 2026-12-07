import test from "node:test";
import assert from "node:assert/strict";
import {
  compileAntibiogramMatrix,
  computeAntibiogramStats,
  classifyWhoAwareCategory,
} from "./antibiogram-matrix";

test("classifyWhoAwareCategory maps Access, Watch, and Reserve drugs accurately", () => {
  assert.equal(classifyWhoAwareCategory("Amikacin"), "Access");
  assert.equal(classifyWhoAwareCategory("Meropenem"), "Watch");
  assert.equal(classifyWhoAwareCategory("Colistin"), "Reserve");
});

test("compileAntibiogramMatrix aggregates real AMR records and computes susceptibility percentages", () => {
  const amrRecords = [
    {
      id: 1,
      patientId: 2,
      organism: "Klebsiella pneumoniae",
      specimenType: "urine",
      susceptibilities: [
        { antibiotic: "Ciprofloxacin", susceptibility: "Resistant (R)", breakpoints: "S <=0.25, R >=1" },
        { antibiotic: "Meropenem", susceptibility: "Susceptible (S)", breakpoints: "S <=1, R >=4" },
      ],
    },
    {
      id: 2,
      patientId: 3,
      organism: "Klebsiella pneumoniae",
      specimenType: "urine",
      susceptibilities: [
        { antibiotic: "Ciprofloxacin", susceptibility: "Resistant (R)", breakpoints: "S <=0.25, R >=1" },
        { antibiotic: "Meropenem", susceptibility: "Susceptible (S)", breakpoints: "S <=1, R >=4" },
      ],
    },
  ];

  const matrix = compileAntibiogramMatrix(amrRecords, []);
  assert.equal(matrix.length, 2);

  const cipro = matrix.find((r) => r.antibiotic === "Ciprofloxacin");
  assert.ok(cipro);
  assert.equal(cipro.isolates, 2);
  assert.equal(cipro.resistantPct, 100);
  assert.equal(cipro.susceptiblePct, 0);

  const mero = matrix.find((r) => r.antibiotic === "Meropenem");
  assert.ok(mero);
  assert.equal(mero.isolates, 2);
  assert.equal(mero.susceptiblePct, 100);
  assert.equal(mero.resistantPct, 0);

  const stats = computeAntibiogramStats(matrix, amrRecords.length);
  assert.equal(stats.totalLabTests, 2);
  assert.equal(stats.totalIsolates, 4);
  assert.equal(stats.avgSusceptibility, 50);
  assert.equal(stats.avgResistance, 50);
  assert.equal(stats.priorityAlerts.length, 1);
});

test("compileAntibiogramMatrix returns empty array when no real AMR records or culture cases exist", () => {
  const matrix = compileAntibiogramMatrix([], []);
  assert.equal(matrix.length, 0);
  const stats = computeAntibiogramStats(matrix, 0);
  assert.equal(stats.totalLabTests, 0);
  assert.equal(stats.totalIsolates, 0);
});
