import test from "node:test";
import assert from "node:assert/strict";
import { filterGlobalPatients } from "./global-patient-search";

const SAMPLE_PATIENTS = [
  {
    id: 1,
    patientId: "PAT-2026-001",
    name: "Aarav Sharma",
    age: 54,
    gender: "Male",
    region: "Delhi",
    latestAmrRecord: {
      recordId: "AMR-001",
      organism: "Klebsiella pneumoniae",
      predictedRisk: "high",
      predictedProbability: 0.84,
    },
  },
  {
    id: 2,
    patientId: "PAT-2026-002",
    name: "Meera Nair",
    age: 38,
    gender: "Female",
    region: "Kerala",
  },
  {
    id: 3,
    patientId: "PAT-2026-019",
    name: "Rajesh Verma",
    age: 62,
    gender: "Male",
    region: "Mumbai",
  },
];

test("filterGlobalPatients finds patients by name or patientId and ranks exact/prefix matches first", () => {
  const byName = filterGlobalPatients(SAMPLE_PATIENTS, "meera");
  assert.equal(byName.length, 1);
  assert.equal(byName[0].name, "Meera Nair");
  assert.equal(byName[0].patientId, "PAT-2026-002");

  const byId = filterGlobalPatients(SAMPLE_PATIENTS, "019");
  assert.equal(byId.length, 1);
  assert.equal(byId[0].name, "Rajesh Verma");

  const emptyQuery = filterGlobalPatients(SAMPLE_PATIENTS, "");
  assert.equal(emptyQuery.length, 3);
  // High-risk AMR patient is prioritized when query is empty
  assert.equal(emptyQuery[0].name, "Aarav Sharma");
  assert.equal(emptyQuery[0].amrRisk.isHighRisk, true);
});
