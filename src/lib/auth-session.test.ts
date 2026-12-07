import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyEmailSignInError,
  isBuiltInDemoEmail,
  isStoredSessionAlignedWithFirebase,
  mapPasswordResetError,
  resolveInitialAuthAction,
  shouldAutoMigrateLocalAccount,
  validateResetEmail,
} from "./auth-session";

test("resolveInitialAuthAction syncs whenever an active Firebase user is detected", () => {
  assert.equal(
    resolveInitialAuthAction({
      hasFirebaseUser: true,
      firebaseEmail: "doc@hospital.org",
      storedToken: null,
      storedAuthMode: null,
    }),
    "sync_firebase"
  );

  assert.equal(
    resolveInitialAuthAction({
      hasFirebaseUser: true,
      firebaseEmail: "doc@hospital.org",
      storedToken: "existing-jwt",
      storedAuthMode: "firebase",
      storedUserEmail: "other@hospital.org",
    }),
    "sync_firebase"
  );
});

test("resolveInitialAuthAction clears stale firebase sessions when Firebase signs out", () => {
  assert.equal(
    resolveInitialAuthAction({
      hasFirebaseUser: false,
      storedToken: "stale-jwt",
      storedAuthMode: "firebase",
    }),
    "clear_stale_firebase"
  );
});

test("resolveInitialAuthAction validates local token or remains anonymous when no Firebase user exists", () => {
  assert.equal(
    resolveInitialAuthAction({
      hasFirebaseUser: false,
      storedToken: "local-jwt-123",
      storedAuthMode: "local",
    }),
    "validate_local_token"
  );

  assert.equal(
    resolveInitialAuthAction({
      hasFirebaseUser: false,
      storedToken: "legacy-jwt-without-mode",
      storedAuthMode: null,
    }),
    "validate_local_token"
  );

  assert.equal(
    resolveInitialAuthAction({
      hasFirebaseUser: false,
      storedToken: "",
      storedAuthMode: null,
    }),
    "anonymous"
  );
});

test("isStoredSessionAlignedWithFirebase compares emails case-insensitively and requires token", () => {
  assert.equal(
    isStoredSessionAlignedWithFirebase("Doc@Hospital.org", "doc@hospital.org", "jwt"),
    true
  );
  assert.equal(
    isStoredSessionAlignedWithFirebase("doc@hospital.org", "other@hospital.org", "jwt"),
    false
  );
  assert.equal(
    isStoredSessionAlignedWithFirebase("doc@hospital.org", "doc@hospital.org", ""),
    false
  );
});

test("validateResetEmail trims, lowercases, and rejects invalid or empty emails", () => {
  const ok = validateResetEmail("  Dr.Priya@Hospital.ORG  ");
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedEmail, "dr.priya@hospital.org");

  assert.equal(validateResetEmail("").valid, false);
  assert.equal(validateResetEmail("not-an-email").valid, false);
  assert.equal(validateResetEmail("a@b").valid, false);
});

test("mapPasswordResetError prevents email enumeration and gives clear actionable feedback", () => {
  const notFound = mapPasswordResetError("auth/user-not-found", "doc@hospital.org");
  assert.equal(notFound.sent, true);
  assert.match(notFound.message, /If an account is registered/i);

  const invalid = mapPasswordResetError("auth/invalid-email", "bad");
  assert.equal(invalid.sent, false);
  assert.match(invalid.message, /valid clinical email/i);

  const disabled = mapPasswordResetError("auth/operation-not-allowed", "doc@hospital.org");
  assert.equal(disabled.sent, false);
  assert.match(disabled.message, /Firebase Console/i);

  const rateLimited = mapPasswordResetError("auth/too-many-requests", "doc@hospital.org");
  assert.equal(rateLimited.sent, false);
  assert.match(rateLimited.message, /wait a few minutes/i);
});

test("classifyEmailSignInError distinguishes disabled provider, fallback credentials, and hard lockouts", () => {
  const disabled = classifyEmailSignInError("auth/operation-not-allowed");
  assert.equal(disabled.action, "fallback_local_disabled");
  assert.equal(disabled.providerDisabled, true);
  assert.match(disabled.userMessage, /Firebase Console/i);

  const invalid = classifyEmailSignInError("auth/invalid-credential");
  assert.equal(invalid.action, "fallback_local_credentials");
  assert.equal(Boolean(invalid.providerDisabled), false);
  assert.match(invalid.userMessage, /Continue with Google/i);

  const locked = classifyEmailSignInError("auth/too-many-requests");
  assert.equal(locked.action, "stop_with_error");
});

test("shouldAutoMigrateLocalAccount skips built-in demo accounts and triggers on missing cloud accounts", () => {
  assert.equal(isBuiltInDemoEmail("consultant@test.com"), true);
  assert.equal(isBuiltInDemoEmail("real.doctor@clinic.org"), false);

  assert.equal(shouldAutoMigrateLocalAccount("consultant@test.com", "auth/user-not-found"), false);
  assert.equal(shouldAutoMigrateLocalAccount("real.doctor@clinic.org", "auth/operation-not-allowed"), false);
  assert.equal(shouldAutoMigrateLocalAccount("real.doctor@clinic.org", "auth/user-not-found"), true);
  assert.equal(shouldAutoMigrateLocalAccount("real.doctor@clinic.org", "auth/invalid-credential"), true);
});
