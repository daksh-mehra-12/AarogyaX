import type { User as FirebaseUser } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "@/lib/firebase";

export const BOOTSTRAP_ADMIN_EMAIL = "dakshmehra817@gmail.com";

export type CloudRole = "intern" | "junior" | "consultant" | "admin";
export type CloudCaseStatus = "open" | "in_progress" | "resolved" | "closed";
export type CloudAdrStatus = "submitted" | "reviewed" | "closed";

export interface CloudUserProfile {
  uid: string;
  name: string;
  email: string;
  role: CloudRole;
  persistedInFirestore: boolean;
}

export type GoogleSignInDecision =
  | { kind: "existing_profile"; profile: CloudUserProfile }
  | { kind: "needs_onboarding"; suggestedName: string; email: string };

export function resolveGoogleSignInDecision(input: {
  existingProfile: CloudUserProfile | null;
  displayName?: string | null;
  email?: string | null;
}): GoogleSignInDecision {
  if (input.existingProfile) {
    return {
      kind: "existing_profile",
      profile: input.existingProfile,
    };
  }
  const email = String(input.email || "").trim();
  const suggestedName = String(input.displayName || "").trim();
  return {
    kind: "needs_onboarding",
    suggestedName,
    email,
  };
}

export interface CloudPatientPayload {
  ownerUid: string;
  patientId: string;
  name: string;
  age: number;
  gender: string;
  weight?: number;
  region?: string;
  bloodGroup?: string;
  diabetes?: boolean;
  ckd?: boolean;
  pregnancy?: boolean;
  immunocompromised?: boolean;
}

export interface CloudCasePayload {
  ownerUid: string;
  caseNumber: string;
  patientExternalId?: string;
  patientName?: string;
  infectionType: string;
  severity?: string;
  organism?: string;
  status: CloudCaseStatus;
  icuStatus?: boolean;
  priorAntibiotics?: boolean;
  clinicalNotes?: string;
}

export interface CloudAmrPayload {
  ownerUid: string;
  recordId: string;
  patientExternalId?: string;
  specimenType: string;
  collectionDate: string;
  organism: string;
  cultureResult?: string;
  department?: string;
  laboratoryNotes?: string;
  predictedRisk?: string;
  recommendedDrug?: string;
}

export interface CloudAdrPayload {
  ownerUid: string;
  reportNumber: string;
  drugName: string;
  reactionDescription: string;
  severity: string;
  outcome: string;
  onsetDate?: string;
  status: CloudAdrStatus;
}

// ── Pure Validation & Payload Builders (Blueprint-synchronized) ──────────────

export function sanitizeFirestoreDocId(raw: string): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  const nonEmpty = cleaned.length > 0 ? cleaned : "record";
  return nonEmpty.slice(0, 128);
}

export function buildScopedDocId(prefix: string, ownerUid: string, externalId: string): string {
  const uidPart = sanitizeFirestoreDocId(ownerUid).slice(0, 20);
  const idPart = sanitizeFirestoreDocId(externalId).slice(0, 90);
  return sanitizeFirestoreDocId(`${prefix}_${uidPart}_${idPart}`);
}

function clampString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function requiredString(val: unknown, fallback: string, maxLen: number): string {
  return clampString(val, maxLen) ?? fallback.slice(0, maxLen);
}

export function normalizeCloudRole(
  preferredRole: string | undefined,
  email: string
): CloudRole {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (normalizedEmail === BOOTSTRAP_ADMIN_EMAIL) {
    return "admin";
  }
  const role = String(preferredRole || "").trim().toLowerCase();
  if (role === "intern" || role === "junior" || role === "consultant") {
    return role;
  }
  return "consultant";
}

export function normalizeCaseStatus(raw: unknown): CloudCaseStatus {
  const normalized = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/-/g, "_");
  if (
    normalized === "open" ||
    normalized === "in_progress" ||
    normalized === "resolved" ||
    normalized === "closed"
  ) {
    return normalized;
  }
  return "open";
}

export function normalizeAdrStatus(raw: unknown): CloudAdrStatus {
  const normalized = String(raw || "").trim().toLowerCase();
  if (normalized === "submitted" || normalized === "reviewed" || normalized === "closed") {
    return normalized;
  }
  return "submitted";
}

export function buildFirestorePatientPayload(
  ownerUid: string,
  data: {
    patientId: string;
    name: string;
    age: number;
    gender: string;
    weight?: number | null;
    region?: string | null;
    bloodGroup?: string | null;
    diabetes?: boolean;
    ckd?: boolean;
    pregnancy?: boolean;
    immunocompromised?: boolean;
  }
): CloudPatientPayload {
  const ageInt = Math.min(150, Math.max(0, Math.round(Number(data.age) || 0)));
  const payload: CloudPatientPayload = {
    ownerUid: sanitizeFirestoreDocId(ownerUid),
    patientId: requiredString(data.patientId, "PAT-UNKNOWN", 64),
    name: requiredString(data.name, "Unnamed Patient", 120),
    age: ageInt,
    gender: requiredString(data.gender, "other", 32),
  };

  if (typeof data.weight === "number" && Number.isFinite(data.weight)) {
    payload.weight = data.weight;
  }
  const region = clampString(data.region, 100);
  if (region) payload.region = region;

  const bloodGroup = clampString(data.bloodGroup, 16);
  if (bloodGroup) payload.bloodGroup = bloodGroup;

  if (typeof data.diabetes === "boolean") payload.diabetes = data.diabetes;
  if (typeof data.ckd === "boolean") payload.ckd = data.ckd;
  if (typeof data.pregnancy === "boolean") payload.pregnancy = data.pregnancy;
  if (typeof data.immunocompromised === "boolean") {
    payload.immunocompromised = data.immunocompromised;
  }

  return payload;
}

export function buildFirestoreCasePayload(
  ownerUid: string,
  data: {
    caseNumber: string;
    patientExternalId?: string | null;
    patientName?: string | null;
    infectionType: string;
    severity?: string | null;
    organism?: string | null;
    status?: string | null;
    icuStatus?: boolean;
    priorAntibiotics?: boolean;
    clinicalNotes?: string | null;
  }
): CloudCasePayload {
  const payload: CloudCasePayload = {
    ownerUid: sanitizeFirestoreDocId(ownerUid),
    caseNumber: requiredString(data.caseNumber, "CASE-UNKNOWN", 64),
    infectionType: requiredString(data.infectionType, "other", 100),
    status: normalizeCaseStatus(data.status),
  };

  const patientExternalId = clampString(data.patientExternalId, 64);
  if (patientExternalId) payload.patientExternalId = patientExternalId;

  const patientName = clampString(data.patientName, 120);
  if (patientName) payload.patientName = patientName;

  const severity = clampString(data.severity, 40);
  if (severity) payload.severity = severity;

  const organism = clampString(data.organism, 150);
  if (organism) payload.organism = organism;

  if (typeof data.icuStatus === "boolean") payload.icuStatus = data.icuStatus;
  if (typeof data.priorAntibiotics === "boolean") {
    payload.priorAntibiotics = data.priorAntibiotics;
  }

  const clinicalNotes = clampString(data.clinicalNotes, 4000);
  if (clinicalNotes) payload.clinicalNotes = clinicalNotes;

  return payload;
}

export function buildFirestoreAmrPayload(
  ownerUid: string,
  data: {
    recordId: string;
    patientExternalId?: string | null;
    specimenType: string;
    collectionDate: string;
    organism: string;
    cultureResult?: string | null;
    department?: string | null;
    laboratoryNotes?: string | null;
    predictedRisk?: string | null;
    recommendedDrug?: string | null;
  }
): CloudAmrPayload {
  const payload: CloudAmrPayload = {
    ownerUid: sanitizeFirestoreDocId(ownerUid),
    recordId: requiredString(data.recordId, "AMR-UNKNOWN", 64),
    specimenType: requiredString(data.specimenType, "blood", 64),
    collectionDate: requiredString(
      data.collectionDate,
      new Date().toISOString().split("T")[0],
      32
    ),
    organism: requiredString(data.organism, "Escherichia coli", 150),
  };

  const patientExternalId = clampString(data.patientExternalId, 64);
  if (patientExternalId) payload.patientExternalId = patientExternalId;

  const cultureResult = clampString(data.cultureResult, 64);
  if (cultureResult) payload.cultureResult = cultureResult;

  const department = clampString(data.department, 100);
  if (department) payload.department = department;

  const laboratoryNotes = clampString(data.laboratoryNotes, 4000);
  if (laboratoryNotes) payload.laboratoryNotes = laboratoryNotes;

  const predictedRisk = clampString(data.predictedRisk, 32);
  if (predictedRisk) payload.predictedRisk = predictedRisk;

  const recommendedDrug = clampString(data.recommendedDrug, 120);
  if (recommendedDrug) payload.recommendedDrug = recommendedDrug;

  return payload;
}

export function buildFirestoreAdrPayload(
  ownerUid: string,
  data: {
    reportNumber: string;
    drugName: string;
    reactionDescription: string;
    severity: string;
    outcome: string;
    onsetDate?: string | null;
    status?: string | null;
  }
): CloudAdrPayload {
  const payload: CloudAdrPayload = {
    ownerUid: sanitizeFirestoreDocId(ownerUid),
    reportNumber: requiredString(data.reportNumber, "ADR-UNKNOWN", 64),
    drugName: requiredString(data.drugName, "Unknown Drug", 150),
    reactionDescription: requiredString(
      data.reactionDescription,
      "Adverse reaction reported",
      2000
    ),
    severity: requiredString(data.severity, "moderate", 40),
    outcome: requiredString(data.outcome, "unknown", 64),
    status: normalizeAdrStatus(data.status),
  };

  const onsetDate = clampString(data.onsetDate, 32);
  if (onsetDate) payload.onsetDate = onsetDate;

  return payload;
}

// ── Pure Concurrency & Upsert Helpers ────────────────────────────────────────

const inFlightProfileQueues = new Map<string, Promise<unknown>>();

export function serializeByKey<T>(
  key: string,
  task: () => Promise<T>,
  queueMap: Map<string, Promise<unknown>> = inFlightProfileQueues
): Promise<T> {
  const previous = queueMap.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(() => task());
  queueMap.set(key, next);
  next.finally(() => {
    if (queueMap.get(key) === next) {
      queueMap.delete(key);
    }
  });
  return next;
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code || "").toLowerCase();
  const message = String((error as { message?: unknown }).message || "").toLowerCase();
  return (
    code === "permission-denied" ||
    code === "firestore/permission-denied" ||
    message.includes("missing or insufficient permissions") ||
    message.includes("permission-denied")
  );
}

export interface UserProfileStoreAdapter {
  getProfile: () => Promise<{ exists: boolean; data?: Record<string, unknown> }>;
  createProfile: (payload: {
    uid: string;
    name: string;
    email: string;
    role: CloudRole;
  }) => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;
  refreshAuthToken?: () => Promise<void>;
  onError: (error: unknown, operation: OperationType) => never;
}

export async function runEnsureUserProfile(
  params: {
    uid: string;
    tokenEmail: string;
    displayName: string;
    displayNameOverride?: string;
    assignedRole: CloudRole;
    emailVerified: boolean;
  },
  adapter: UserProfileStoreAdapter
): Promise<CloudUserProfile> {
  const { uid, tokenEmail, displayName, displayNameOverride, assignedRole, emailVerified } =
    params;

  // Firestore write rules strictly enforce verified emails (request.auth.token.email_verified == true).
  // Newly created Email/Password accounts can sign in immediately and sync to Firestore once verified.
  if (!emailVerified) {
    return {
      uid,
      name: displayName,
      email: tokenEmail,
      role: assignedRole,
      persistedInFirestore: false,
    };
  }

  const resolveExistingProfile = async (
    existingData: Record<string, unknown>
  ): Promise<CloudUserProfile> => {
    const role = (existingData.role as CloudRole) || assignedRole;
    const desiredName = clampString(displayNameOverride, 120);
    if (desiredName && desiredName !== existingData.name) {
      try {
        await adapter.updateProfileName(desiredName);
      } catch {
        // Non-blocking profile name refresh
      }
      return {
        uid,
        name: desiredName,
        email: String(existingData.email || tokenEmail),
        role,
        persistedInFirestore: true,
      };
    }
    return {
      uid,
      name: String(existingData.name || displayName),
      email: String(existingData.email || tokenEmail),
      role,
      persistedInFirestore: true,
    };
  };

  let existingSnap;
  try {
    existingSnap = await adapter.getProfile();
  } catch (error) {
    adapter.onError(error, OperationType.GET);
  }

  if (existingSnap.exists && existingSnap.data) {
    return resolveExistingProfile(existingSnap.data);
  }

  const createPayload = {
    uid,
    name: displayName,
    email: tokenEmail,
    role: assignedRole,
  };

  try {
    await adapter.createProfile(createPayload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      // Recover cleanly if a concurrent tab/session created users/{uid} between getDoc and setDoc
      try {
        const recheckSnap = await adapter.getProfile();
        if (recheckSnap.exists && recheckSnap.data) {
          return resolveExistingProfile(recheckSnap.data);
        }
      } catch {
        // Ignore recheck failure and proceed to token refresh retry
      }

      // Refresh auth token once in case the Firestore channel had not yet attached the verified token
      if (adapter.refreshAuthToken) {
        try {
          await adapter.refreshAuthToken();
          await adapter.createProfile(createPayload);
          return {
            uid,
            name: displayName,
            email: tokenEmail,
            role: assignedRole,
            persistedInFirestore: true,
          };
        } catch (retryError) {
          adapter.onError(retryError, OperationType.CREATE);
        }
      }
    }
    adapter.onError(error, OperationType.CREATE);
  }

  return {
    uid,
    name: displayName,
    email: tokenEmail,
    role: assignedRole,
    persistedInFirestore: true,
  };
}

// ── Firestore Operations ─────────────────────────────────────────────────────

export async function getExistingUserProfileFromFirestore(
  firebaseUser: FirebaseUser
): Promise<CloudUserProfile | null> {
  const uid = sanitizeFirestoreDocId(firebaseUser.uid);
  const path = `users/${uid}`;
  const userRef = doc(db, "users", uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) {
    return null;
  }

  const data = snap.data();
  const tokenEmail = String(firebaseUser.email || "").trim();
  const role = (data.role as CloudRole) || normalizeCloudRole(undefined, tokenEmail);
  return {
    uid,
    name: String(data.name || firebaseUser.displayName || tokenEmail.split("@")[0] || "Clinician"),
    email: String(data.email || tokenEmail),
    role,
    persistedInFirestore: true,
  };
}

export async function ensureUserProfileInFirestore(
  firebaseUser: FirebaseUser,
  preferredRole?: string,
  displayNameOverride?: string
): Promise<CloudUserProfile> {
  const uid = sanitizeFirestoreDocId(firebaseUser.uid);
  // Preserve exact casing from Firebase Auth token so incoming().email == request.auth.token.email always holds
  const tokenEmail = String(firebaseUser.email || "").trim();
  const displayName = requiredString(
    displayNameOverride || firebaseUser.displayName,
    tokenEmail.split("@")[0] || "Clinician",
    120
  );
  const path = `users/${uid}`;
  const userRef = doc(db, "users", uid);
  const assignedRole = normalizeCloudRole(preferredRole, tokenEmail);

  return serializeByKey(uid, () =>
    runEnsureUserProfile(
      {
        uid,
        tokenEmail,
        displayName,
        displayNameOverride,
        assignedRole,
        emailVerified: Boolean(firebaseUser.emailVerified),
      },
      {
        getProfile: async () => {
          const snap = await getDoc(userRef);
          return { exists: snap.exists(), data: snap.exists() ? snap.data() : undefined };
        },
        createProfile: async (payload) => {
          await setDoc(userRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        },
        updateProfileName: async (name) => {
          await updateDoc(userRef, {
            name,
            updatedAt: serverTimestamp(),
          });
        },
        refreshAuthToken: async () => {
          await firebaseUser.getIdToken(true);
        },
        onError: (error, operation) => handleFirestoreError(error, operation, path),
      }
    )
  );
}

export async function fetchUserCloudRecords(uid: string): Promise<{
  patients: Record<string, unknown>[];
  cases: Record<string, unknown>[];
  amrRecords: Record<string, unknown>[];
  adrReports: Record<string, unknown>[];
}> {
  const safeUid = sanitizeFirestoreDocId(uid);

  const queryCollection = async (colName: string) => {
    try {
      const q = query(collection(db, colName), where("ownerUid", "==", safeUid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        const { createdAt: _c, updatedAt: _u, ...rest } = data;
        return rest;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const [patients, cases, amrRecords, adrReports] = await Promise.all([
    queryCollection("patients"),
    queryCollection("cases"),
    queryCollection("amrRecords"),
    queryCollection("adrReports"),
  ]);

  return { patients, cases, amrRecords, adrReports };
}

export async function hydrateCloudDataToBackend(
  uid: string,
  backendToken: string
): Promise<{
  patients: number;
  cases: number;
  amrRecords: number;
  adrReports: number;
} | null> {
  if (!backendToken) return null;
  const records = await fetchUserCloudRecords(uid);
  const totalCount =
    records.patients.length +
    records.cases.length +
    records.amrRecords.length +
    records.adrReports.length;

  if (totalCount === 0) {
    return { patients: 0, cases: 0, amrRecords: 0, adrReports: 0 };
  }

  const res = await fetch("/api/auth/sync/hydrate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${backendToken}`,
    },
    body: JSON.stringify(records),
  });

  if (!res.ok) {
    return null;
  }
  const body = await res.json().catch(() => null);
  return body?.hydrated ?? null;
}

export async function syncPatientToCloud(patient: {
  patientId: string;
  name: string;
  age: number;
  gender: string;
  weight?: number | null;
  region?: string | null;
  bloodGroup?: string | null;
  diabetes?: boolean;
  ckd?: boolean;
  pregnancy?: boolean;
  immunocompromised?: boolean;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;

  const docId = buildScopedDocId("pat", currentUser.uid, patient.patientId);
  const path = `patients/${docId}`;
  const ref = doc(db, "patients", docId);
  const payload = buildFirestorePatientPayload(currentUser.uid, patient);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const { ownerUid: _o, patientId: _p, ...mutableFields } = payload;
    try {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncCaseToCloud(clinicalCase: {
  caseNumber: string;
  patient?: { patientId?: string; name?: string } | null;
  patientExternalId?: string | null;
  patientName?: string | null;
  infectionType: string;
  severity?: string | null;
  organism?: string | null;
  status?: string | null;
  icuStatus?: boolean;
  priorAntibiotics?: boolean;
  clinicalNotes?: string | null;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;

  const docId = buildScopedDocId("case", currentUser.uid, clinicalCase.caseNumber);
  const path = `cases/${docId}`;
  const ref = doc(db, "cases", docId);
  const payload = buildFirestoreCasePayload(currentUser.uid, {
    caseNumber: clinicalCase.caseNumber,
    patientExternalId: clinicalCase.patientExternalId ?? clinicalCase.patient?.patientId,
    patientName: clinicalCase.patientName ?? clinicalCase.patient?.name,
    infectionType: clinicalCase.infectionType,
    severity: clinicalCase.severity,
    organism: clinicalCase.organism,
    status: clinicalCase.status,
    icuStatus: clinicalCase.icuStatus,
    priorAntibiotics: clinicalCase.priorAntibiotics,
    clinicalNotes: clinicalCase.clinicalNotes,
  });

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    if (existingSnap.data()?.status === "closed") return;
    const patch: Record<string, unknown> = {
      status: payload.status,
      updatedAt: serverTimestamp(),
    };
    if (payload.organism) patch.organism = payload.organism;
    if (payload.severity) patch.severity = payload.severity;
    if (payload.clinicalNotes) patch.clinicalNotes = payload.clinicalNotes;
    try {
      await updateDoc(ref, patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCaseInCloud(
  caseNumber: string,
  updates: {
    status?: string | null;
    organism?: string | null;
    severity?: string | null;
    clinicalNotes?: string | null;
  }
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified || !caseNumber) return;

  const docId = buildScopedDocId("case", currentUser.uid, caseNumber);
  const path = `cases/${docId}`;
  const ref = doc(db, "cases", docId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) return;
  if (snap.data()?.status === "closed") return;

  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.status) patch.status = normalizeCaseStatus(updates.status);
  const organism = clampString(updates.organism, 150);
  if (organism) patch.organism = organism;
  const severity = clampString(updates.severity, 40);
  if (severity) patch.severity = severity;
  const clinicalNotes = clampString(updates.clinicalNotes, 4000);
  if (clinicalNotes) patch.clinicalNotes = clinicalNotes;

  try {
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncAmrRecordToCloud(record: {
  recordId: string;
  patientExternalId?: string | null;
  specimenType: string;
  collectionDate: string;
  organism: string;
  cultureResult?: string | null;
  department?: string | null;
  laboratoryNotes?: string | null;
  predictedRisk?: string | null;
  recommendedDrug?: string | null;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;

  const docId = buildScopedDocId("amr", currentUser.uid, record.recordId);
  const path = `amrRecords/${docId}`;
  const ref = doc(db, "amrRecords", docId);
  const payload = buildFirestoreAmrPayload(currentUser.uid, record);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const { ownerUid: _o, recordId: _r, patientExternalId: _p, ...mutableFields } = payload;
    try {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncAdrReportToCloud(report: {
  reportNumber: string;
  drugName: string;
  reactionDescription: string;
  severity: string;
  outcome: string;
  onsetDate?: string | null;
  status?: string | null;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;

  const docId = buildScopedDocId("adr", currentUser.uid, report.reportNumber);
  const path = `adrReports/${docId}`;
  const ref = doc(db, "adrReports", docId);
  const payload = buildFirestoreAdrPayload(currentUser.uid, report);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    if (existingSnap.data()?.status === "closed") return;
    try {
      await updateDoc(ref, {
        outcome: payload.outcome,
        status: payload.status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
