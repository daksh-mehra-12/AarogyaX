export type AuthMode = "firebase" | "local";

export type InitialAuthAction =
  | "sync_firebase"
  | "clear_stale_firebase"
  | "validate_local_token"
  | "anonymous";

export interface InitialAuthStateInput {
  hasFirebaseUser: boolean;
  firebaseEmail?: string | null;
  storedToken?: string | null;
  storedAuthMode?: string | null;
  storedUserEmail?: string | null;
}

export interface PasswordResetOutcome {
  sent: boolean;
  message: string;
}

/**
 * Pure decision function for reconciling Firebase Auth state against any
 * persisted browser session on initial load or cross-tab auth changes.
 */
export function resolveInitialAuthAction(
  input: InitialAuthStateInput
): InitialAuthAction {
  const token = (input.storedToken || "").trim();
  const mode = (input.storedAuthMode || "").trim().toLowerCase();

  if (input.hasFirebaseUser) {
    // Always validate/refresh active Firebase sessions against the Firebase backend
    // and ensure the backend JWT matches the active Firebase identity.
    return "sync_firebase";
  }

  if (mode === "firebase") {
    // User signed out of Firebase in another tab/browser or session expired:
    // purge stale local JWT so no mismatched state remains.
    return "clear_stale_firebase";
  }

  if (token.length > 0) {
    // Validate existing local JWT against /api/auth/me before trusting it.
    return "validate_local_token";
  }

  return "anonymous";
}

/**
 * Checks whether a persisted session already matches the active Firebase user email.
 */
export function isStoredSessionAlignedWithFirebase(
  firebaseEmail: string | null | undefined,
  storedUserEmail: string | null | undefined,
  storedToken: string | null | undefined
): boolean {
  const fb = (firebaseEmail || "").trim().toLowerCase();
  const stored = (storedUserEmail || "").trim().toLowerCase();
  const token = (storedToken || "").trim();
  return Boolean(fb && stored && token && fb === stored);
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateResetEmail(rawEmail: string): {
  valid: boolean;
  normalizedEmail: string;
  error?: string;
} {
  const normalizedEmail = String(rawEmail || "").trim().toLowerCase();
  if (!normalizedEmail) {
    return {
      valid: false,
      normalizedEmail: "",
      error: "Please enter your clinical email address.",
    };
  }
  if (normalizedEmail.length > 254 || !SIMPLE_EMAIL_REGEX.test(normalizedEmail)) {
    return {
      valid: false,
      normalizedEmail,
      error: "Please enter a valid clinical email address.",
    };
  }
  return { valid: true, normalizedEmail };
}

/**
 * Maps Firebase Auth `sendPasswordResetEmail` errors into safe, user-friendly
 * outcomes. Deliberately avoids revealing whether an account exists for
 * `auth/user-not-found` to prevent email enumeration.
 */
export function mapPasswordResetError(
  code: string | undefined,
  email: string
): PasswordResetOutcome {
  switch (code) {
    case "auth/user-not-found":
      return {
        sent: true,
        message: `If an account is registered for ${email}, a password reset link has been sent. Please check your inbox and spam folder.`,
      };
    case "auth/invalid-email":
      return {
        sent: false,
        message: "Please enter a valid clinical email address.",
      };
    case "auth/too-many-requests":
      return {
        sent: false,
        message:
          "Too many password reset requests were made recently. Please wait a few minutes before trying again.",
      };
    case "auth/operation-not-allowed":
      return {
        sent: false,
        message:
          "Email/Password recovery is not enabled in Firebase Console yet. Enable Email/Password under Authentication → Sign-in method, or sign in directly with Google (Cloud Sync).",
      };
    case "auth/network-request-failed":
      return {
        sent: false,
        message:
          "Unable to reach Firebase authentication servers. Please check your internet connection and try again.",
      };
    default:
      return {
        sent: false,
        message:
          "Could not send password reset email right now. Please try again or sign in with Google (Cloud Sync).",
      };
  }
}

export type EmailAuthFallbackAction =
  | "fallback_local_disabled"
  | "fallback_local_credentials"
  | "stop_with_error";

export interface EmailAuthClassification {
  action: EmailAuthFallbackAction;
  userMessage: string;
  providerDisabled?: boolean;
}

const DEMO_LOCAL_EMAILS = new Set([
  "intern@test.com",
  "jr@test.com",
  "consultant@test.com",
  "admin@test.com",
]);

export function isBuiltInDemoEmail(email: string): boolean {
  return DEMO_LOCAL_EMAILS.has(String(email || "").trim().toLowerCase());
}

/**
 * Classifies Firebase Auth Email/Password sign-in errors so the app knows
 * whether to fall back to local backend auth or display a clear message.
 */
export function classifyEmailSignInError(
  code: string | undefined
): EmailAuthClassification {
  switch (code) {
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return {
        action: "fallback_local_disabled",
        providerDisabled: true,
        userMessage:
          "Email/Password sign-in is currently turned off in Firebase Console, so accounts registered with email & password cannot be saved permanently in the cloud database. Enable Email/Password in Firebase Console or use Continue with Google below.",
      };
    case "auth/user-not-found":
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/invalid-login-credentials":
      return {
        action: "fallback_local_credentials",
        userMessage:
          "Invalid email or password. If you created this account with Google, click 'Continue with Google' below, or use 'Forgot password?'.",
      };
    case "auth/too-many-requests":
      return {
        action: "stop_with_error",
        userMessage:
          "Too many failed sign-in attempts. Please wait a few minutes or use 'Forgot password?'.",
      };
    case "auth/user-disabled":
      return {
        action: "stop_with_error",
        userMessage:
          "This account has been disabled. Please contact your system administrator.",
      };
    case "auth/network-request-failed":
      return {
        action: "fallback_local_credentials",
        userMessage:
          "Unable to reach cloud authentication servers. Checking local device session...",
      };
    default:
      return {
        action: "fallback_local_credentials",
        userMessage: "Invalid email or password. Please verify your credentials and try again.",
      };
  }
}

/**
 * Determines whether a locally verified email/password account should be
 * automatically migrated to Firebase Auth so it works on other systems.
 */
export function shouldAutoMigrateLocalAccount(
  email: string,
  firebaseSignInErrorCode: string | undefined
): boolean {
  if (isBuiltInDemoEmail(email)) return false;
  return (
    firebaseSignInErrorCode === "auth/user-not-found" ||
    firebaseSignInErrorCode === "auth/invalid-credential" ||
    firebaseSignInErrorCode === "auth/invalid-login-credentials"
  );
}

