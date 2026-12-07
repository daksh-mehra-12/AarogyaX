import test from "node:test";
import assert from "node:assert/strict";
import {
  BOOTSTRAP_ADMIN_EMAIL,
  buildFirestoreAdrPayload,
  buildFirestoreAmrPayload,
  buildFirestoreCasePayload,
  buildFirestorePatientPayload,
  buildScopedDocId,
  isPermissionDeniedError,
  normalizeAdrStatus,
  normalizeCaseStatus,
  normalizeCloudRole,
  resolveGoogleSignInDecision,
  runEnsureUserProfile,
  sanitizeFirestoreDocId,
  serializeByKey,
} from "./cloud-sync";

test("sanitizeFirestoreDocId strips unsafe path chars and enforces 1..128 bounds", () => {
  assert.equal(sanitizeFirestoreDocId("PAT/2026 ..#1"), "PAT_2026____1");
  assert.equal(sanitizeFirestoreDocId("   "), "record");
  const overlong = "a".repeat(200);
  assert.equal(sanitizeFirestoreDocId(overlong).length, 128);
  assert.match(sanitizeFirestoreDocId("PAT-101_A"), /^[a-zA-Z0-9_-]+$/);
});

test("buildScopedDocId isolates doc IDs per owner UID", () => {
  const idA = buildScopedDocId("pat", "uidAlpha12345", "PAT-001");
  const idB = buildScopedDocId("pat", "uidBeta67890", "PAT-001");
  assert.notEqual(idA, idB);
  assert.match(idA, /^[a-zA-Z0-9_-]+$/);
  assert.ok(idA.length <= 128);
});

test("normalizeCloudRole blocks self-assigned admin for non-bootstrap emails", () => {
  assert.equal(normalizeCloudRole("admin", "attacker@hospital.org"), "consultant");
  assert.equal(normalizeCloudRole("intern", "doc@hospital.org"), "intern");
  assert.equal(normalizeCloudRole("junior", "doc@hospital.org"), "junior");
  assert.equal(normalizeCloudRole("intern", BOOTSTRAP_ADMIN_EMAIL), "admin");
});

test("normalizeCaseStatus and normalizeAdrStatus map UI enums to Firestore blueprint enums", () => {
  assert.equal(normalizeCaseStatus("in-progress"), "in_progress");
  assert.equal(normalizeCaseStatus("resolved"), "resolved");
  assert.equal(normalizeCaseStatus("unknown_state"), "open");

  assert.equal(normalizeAdrStatus("pending"), "submitted");
  assert.equal(normalizeAdrStatus("reviewed"), "reviewed");
  assert.equal(normalizeAdrStatus("closed"), "closed");
});

test("buildFirestorePatientPayload clamps age, strips undefined/NaN, and respects max lengths", () => {
  const payload = buildFirestorePatientPayload("uid_123", {
    patientId: "PAT-999",
    name: "A".repeat(200),
    age: 185.7,
    gender: "female",
    weight: Number.NaN,
    region: "  ",
    bloodGroup: "O+",
    diabetes: true,
    ckd: false,
  });

  assert.equal(payload.ownerUid, "uid_123");
  assert.equal(payload.name.length, 120);
  assert.equal(payload.age, 150);
  assert.equal(Number.isInteger(payload.age), true);
  assert.equal("weight" in payload, false);
  assert.equal("region" in payload, false);
  assert.equal(payload.bloodGroup, "O+");
  assert.equal(payload.diabetes, true);
  assert.equal(payload.ckd, false);
});

test("buildFirestoreCasePayload enforces allowed keys and normalizes status", () => {
  const payload = buildFirestoreCasePayload("uid_123", {
    caseNumber: "CASE-42",
    patientExternalId: "PAT-01",
    infectionType: "pneumonia",
    status: "in-progress",
    clinicalNotes: "N".repeat(5000),
    icuStatus: true,
  });

  assert.equal(payload.status, "in_progress");
  assert.equal(payload.clinicalNotes?.length, 4000);
  assert.equal(payload.icuStatus, true);
  assert.equal("organism" in payload, false);
});

test("buildFirestoreAmrPayload and buildFirestoreAdrPayload strictly satisfy blueprint constraints", () => {
  const amr = buildFirestoreAmrPayload("uid_123", {
    recordId: "AMR-77",
    specimenType: "blood",
    collectionDate: "2026-11-30",
    organism: "Klebsiella pneumoniae",
    predictedRisk: "high",
    recommendedDrug: "Meropenem",
  });
  assert.equal(amr.recordId, "AMR-77");
  assert.equal(amr.predictedRisk, "high");
  assert.equal("laboratoryNotes" in amr, false);

  const adr = buildFirestoreAdrPayload("uid_123", {
    reportNumber: "ADR-12",
    drugName: "Vancomycin",
    reactionDescription: "R".repeat(3000),
    severity: "severe",
    outcome: "recovering",
    status: "pending",
  });
  assert.equal(adr.status, "submitted");
  assert.equal(adr.reactionDescription.length, 2000);
  assert.equal("onsetDate" in adr, false);
});

test("serializeByKey prevents concurrent user profile creates from racing on the same UID", async () => {
  let docData: Record<string, unknown> | undefined;
  let createCalls = 0;
  let updateCalls = 0;
  const queue = new Map<string, Promise<unknown>>();

  const makeAdapter = () => ({
    getProfile: async () => {
      await new Promise((r) => setTimeout(r, 10));
      return { exists: Boolean(docData), data: docData };
    },
    createProfile: async (payload: {
      uid: string;
      name: string;
      email: string;
      role: "intern" | "junior" | "consultant" | "admin";
    }) => {
      createCalls += 1;
      if (docData) {
        const err = new Error("Missing or insufficient permissions.") as Error & {
          code?: string;
        };
        err.code = "permission-denied";
        throw err;
      }
      await new Promise((r) => setTimeout(r, 15));
      docData = { ...payload };
    },
    updateProfileName: async (name: string) => {
      updateCalls += 1;
      if (docData) docData = { ...docData, name };
    },
    onError: (error: unknown): never => {
      throw error;
    },
  });

  const [first, second] = await Promise.all([
    serializeByKey(
      "uid_race_1",
      () =>
        runEnsureUserProfile(
          {
            uid: "uid_race_1",
            tokenEmail: BOOTSTRAP_ADMIN_EMAIL,
            displayName: "Daksh Mehra",
            assignedRole: "admin",
            emailVerified: true,
          },
          makeAdapter()
        ),
      queue
    ),
    serializeByKey(
      "uid_race_1",
      () =>
        runEnsureUserProfile(
          {
            uid: "uid_race_1",
            tokenEmail: BOOTSTRAP_ADMIN_EMAIL,
            displayName: "Dr. Daksh Mehra",
            displayNameOverride: "Dr. Daksh Mehra",
            assignedRole: "admin",
            emailVerified: true,
          },
          makeAdapter()
        ),
      queue
    ),
  ]);

  assert.equal(createCalls, 1);
  assert.equal(updateCalls, 1);
  assert.equal(first.uid, "uid_race_1");
  assert.equal(second.name, "Dr. Daksh Mehra");
  assert.equal(queue.size, 0);
});

test("runEnsureUserProfile recovers cleanly when another tab creates users/{uid} mid-flight", async () => {
  let getCount = 0;
  let updatedName = "";

  const result = await runEnsureUserProfile(
    {
      uid: "uid_cross_tab",
      tokenEmail: "Dr.MixedCase@Hospital.org",
      displayName: "Dr. Custom Name",
      displayNameOverride: "Dr. Custom Name",
      assignedRole: "consultant",
      emailVerified: true,
    },
    {
      getProfile: async () => {
        getCount += 1;
        if (getCount === 1) {
          return { exists: false };
        }
        return {
          exists: true,
          data: {
            uid: "uid_cross_tab",
            name: "Initial Name",
            email: "Dr.MixedCase@Hospital.org",
            role: "consultant",
          },
        };
      },
      createProfile: async () => {
        const err = new Error("Missing or insufficient permissions.") as Error & {
          code?: string;
        };
        err.code = "permission-denied";
        throw err;
      },
      updateProfileName: async (name) => {
        updatedName = name;
      },
      onError: (error): never => {
        throw error;
      },
    }
  );

  assert.equal(getCount, 2);
  assert.equal(updatedName, "Dr. Custom Name");
  assert.equal(result.email, "Dr.MixedCase@Hospital.org");
  assert.equal(result.name, "Dr. Custom Name");
});

test("runEnsureUserProfile retries create once after refreshing auth token and classifies permission errors", async () => {
  assert.equal(isPermissionDeniedError({ code: "permission-denied" }), true);
  assert.equal(
    isPermissionDeniedError(new Error("Missing or insufficient permissions.")),
    true
  );
  assert.equal(isPermissionDeniedError(new Error("network timeout")), false);

  let createAttempts = 0;
  let refreshed = false;

  const profile = await runEnsureUserProfile(
    {
      uid: "uid_refresh_retry",
      tokenEmail: BOOTSTRAP_ADMIN_EMAIL,
      displayName: "Dr. Daksh",
      assignedRole: "admin",
      emailVerified: true,
    },
    {
      getProfile: async () => ({ exists: false }),
      createProfile: async () => {
        createAttempts += 1;
        if (!refreshed) {
          const err = new Error("Missing or insufficient permissions.") as Error & {
            code?: string;
          };
          err.code = "permission-denied";
          throw err;
        }
      },
      updateProfileName: async () => {},
      refreshAuthToken: async () => {
        refreshed = true;
      },
      onError: (error): never => {
        throw error;
      },
    }
  );

  assert.equal(refreshed, true);
  assert.equal(createAttempts, 2);
  assert.equal(profile.role, "admin");
  assert.equal(profile.persistedInFirestore, true);

  const unverified = await runEnsureUserProfile(
    {
      uid: "uid_unverified",
      tokenEmail: "newdoc@hospital.org",
      displayName: "Dr. New",
      assignedRole: "junior",
      emailVerified: false,
    },
    {
      getProfile: async () => {
        throw new Error("should not read Firestore when unverified");
      },
      createProfile: async () => {
        throw new Error("should not write Firestore when unverified");
      },
      updateProfileName: async () => {},
      onError: (error): never => {
        throw error;
      },
    }
  );
  assert.equal(unverified.persistedInFirestore, false);
  assert.equal(unverified.role, "junior");
});

test("resolveGoogleSignInDecision skips Name & Role prompt for existing accounts and requests onboarding only for new accounts", () => {
  const returning = resolveGoogleSignInDecision({
    existingProfile: {
      uid: "uid_existing",
      name: "Dr. Daksh Mehra",
      email: BOOTSTRAP_ADMIN_EMAIL,
      role: "admin",
      persistedInFirestore: true,
    },
    displayName: "Daksh",
    email: BOOTSTRAP_ADMIN_EMAIL,
  });
  assert.equal(returning.kind, "existing_profile");
  if (returning.kind === "existing_profile") {
    assert.equal(returning.profile.name, "Dr. Daksh Mehra");
    assert.equal(returning.profile.role, "admin");
  }

  const firstTime = resolveGoogleSignInDecision({
    existingProfile: null,
    displayName: "  Dr. New Clinician ",
    email: " new.doc@gmail.com ",
  });
  assert.equal(firstTime.kind, "needs_onboarding");
  if (firstTime.kind === "needs_onboarding") {
    assert.equal(firstTime.suggestedName, "Dr. New Clinician");
    assert.equal(firstTime.email, "new.doc@gmail.com");
  }
});
