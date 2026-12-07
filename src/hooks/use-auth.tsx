import * as React from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import { User } from "@/api";
import { auth, googleAuthProvider } from "@/lib/firebase";
import {
  ensureUserProfileInFirestore,
  getExistingUserProfileFromFirestore,
  hydrateCloudDataToBackend,
  resolveGoogleSignInDecision,
} from "@/services/cloud-sync";
import {
  type AuthMode,
  type PasswordResetOutcome,
  classifyEmailSignInError,
  isBuiltInDemoEmail,
  mapPasswordResetError,
  resolveInitialAuthAction,
  shouldAutoMigrateLocalAccount,
  validateResetEmail,
} from "@/lib/auth-session";

const TOKEN_KEY = "aarogya_token";
const USER_KEY = "aarogya_user";
const AUTH_MODE_KEY = "aarogya_auth_mode";

export interface GoogleSignInResult {
  user: User;
  hydrated: {
    patients: number;
    cases: number;
    amrRecords: number;
    adrReports: number;
  } | null;
}

export interface EmailAuthResult {
  user: User;
  cloudSynced: boolean;
  emailVerificationSent?: boolean;
  localOnlyReason?: "password_provider_disabled";
  hydrated?: GoogleSignInResult["hydrated"];
}

export type GoogleSignInOutcome =
  | { status: "cancelled" }
  | { status: "signed_in"; result: GoogleSignInResult }
  | { status: "needs_onboarding"; suggestedName: string; email: string };

interface AuthContextType {
  user: User | null;
  token: string | null;
  authReady: boolean;
  isSyncingSession: boolean;
  isCloudSynced: boolean;
  login: (token: string, user: User, mode?: AuthMode) => void;
  logout: () => void;
  signInWithGoogle: () => Promise<GoogleSignInOutcome>;
  completeGoogleOnboarding: (input: {
    name: string;
    role: string;
  }) => Promise<GoogleSignInResult>;
  cancelGoogleOnboarding: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<EmailAuthResult>;
  registerWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    role: string;
  }) => Promise<EmailAuthResult>;
  sendPasswordReset: (email: string) => Promise<PasswordResetOutcome>;
  switchRole: (newRole: string) => void;
  isAuthenticated: boolean;
}

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

function readStoredUser(): User | null {
  const savedUser = localStorage.getItem(USER_KEY);
  try {
    return savedUser ? (JSON.parse(savedUser) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = React.useState<string | null>(() => {
    return localStorage.getItem(TOKEN_KEY);
  });
  const [user, setUser] = React.useState<User | null>(() => readStoredUser());
  const [authReady, setAuthReady] = React.useState<boolean>(false);
  const [isSyncingSession, setIsSyncingSession] = React.useState<boolean>(true);
  const [isCloudSynced, setIsCloudSynced] = React.useState<boolean>(false);

  // Prevent duplicate backend/Firestore exchanges when signIn/register triggers onAuthStateChanged
  const syncedFirebaseUidRef = React.useRef<string | null>(null);
  const activeSyncPromiseRef = React.useRef<Promise<GoogleSignInResult | null> | null>(null);
  const explicitAuthInFlightRef = React.useRef<boolean>(false);
  const pendingGoogleUserRef = React.useRef<FirebaseUser | null>(null);

  const clearLocalSession = React.useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(AUTH_MODE_KEY);
    syncedFirebaseUidRef.current = null;
    setToken(null);
    setUser(null);
  }, []);

  const login = React.useCallback(
    (newToken: string, newUser: User, mode: AuthMode = "local") => {
      localStorage.setItem(TOKEN_KEY, newToken);
      localStorage.setItem(USER_KEY, JSON.stringify(newUser));
      localStorage.setItem(AUTH_MODE_KEY, mode);
      setToken(newToken);
      setUser(newUser);
    },
    []
  );

  const exchangeFirebaseSession = React.useCallback(
    async (
      firebaseUser: FirebaseUser,
      options?: {
        preferredRole?: string;
        displayNameOverride?: string;
        forceRefreshToken?: boolean;
      }
    ): Promise<GoogleSignInResult> => {
      if (!firebaseUser.emailVerified) {
        await firebaseUser.reload().catch(() => {});
      }
      const idToken = await firebaseUser.getIdToken(
        Boolean(options?.forceRefreshToken)
      );
      const profile = await ensureUserProfileInFirestore(
        firebaseUser,
        options?.preferredRole,
        options?.displayNameOverride
      );

      const res = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          role: options?.preferredRole || undefined,
          defaultRole: profile.persistedInFirestore ? profile.role : undefined,
          name: options?.displayNameOverride || profile.name,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.token || !body?.user) {
        const err = new Error(
          body?.detail ||
            body?.error ||
            "Could not verify cloud sign-in with the clinical server."
        ) as Error & { status?: number };
        err.status = res.status;
        throw err;
      }

      syncedFirebaseUidRef.current = firebaseUser.uid;
      login(body.token, body.user, "firebase");
      setIsCloudSynced(true);
      setIsSyncingSession(false);
      setAuthReady(true);

      let hydrated: GoogleSignInResult["hydrated"] = null;
      if (firebaseUser.emailVerified) {
        try {
          hydrated = await hydrateCloudDataToBackend(firebaseUser.uid, body.token);
        } catch {
          // Keep user signed in if background hydration encounters an error
        }
      }

      return { user: body.user, hydrated };
    },
    [login]
  );

  // Initial-load & live cross-browser/cross-system Firebase session validation
  React.useEffect(() => {
    let isMounted = true;

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!isMounted) return;

      const storedToken = localStorage.getItem(TOKEN_KEY);
      const storedAuthMode = localStorage.getItem(AUTH_MODE_KEY);
      const storedUser = readStoredUser();

      const action = resolveInitialAuthAction({
        hasFirebaseUser: Boolean(fbUser),
        firebaseEmail: fbUser?.email,
        storedToken,
        storedAuthMode,
        storedUserEmail: storedUser?.email,
      });

      if (action === "sync_firebase" && fbUser) {
        setIsCloudSynced(true);
        // Defer to explicit signInWithGoogle/signInWithEmail/registerWithEmail or pending first-time onboarding
        // so onAuthStateChanged never races to create users/{uid} before the user selects Name & Role.
        if (explicitAuthInFlightRef.current || pendingGoogleUserRef.current) {
          return;
        }
        if (
          syncedFirebaseUidRef.current === fbUser.uid &&
          localStorage.getItem(TOKEN_KEY)
        ) {
          if (isMounted) {
            setIsSyncingSession(false);
            setAuthReady(true);
          }
          return;
        }

        if (activeSyncPromiseRef.current) {
          try {
            await activeSyncPromiseRef.current;
          } catch {
            // handled by caller
          } finally {
            if (isMounted) {
              setIsSyncingSession(false);
              setAuthReady(true);
            }
          }
          return;
        }

        setIsSyncingSession(true);
        try {
          await exchangeFirebaseSession(fbUser, { forceRefreshToken: true });
        } catch (err: any) {
          const code = err?.code as string | undefined;
          const status = err?.status as number | undefined;
          if (
            status === 401 ||
            code === "auth/user-token-expired" ||
            code === "auth/user-disabled" ||
            code === "auth/invalid-user-token"
          ) {
            clearLocalSession();
            setIsCloudSynced(false);
            void signOut(auth).catch(() => {});
          }
        } finally {
          if (isMounted) {
            setIsSyncingSession(false);
            setAuthReady(true);
          }
        }
        return;
      }

      setIsCloudSynced(false);

      if (action === "clear_stale_firebase") {
        clearLocalSession();
        if (isMounted) {
          setIsSyncingSession(false);
          setAuthReady(true);
        }
        return;
      }

      if (action === "validate_local_token" && storedToken) {
        setIsSyncingSession(true);
        try {
          const res = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${storedToken}` },
          });
          if (!isMounted) return;
          if (res.ok) {
            const freshUser = (await res.json()) as User;
            localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
            setUser(freshUser);
          } else if (res.status === 401) {
            clearLocalSession();
          }
        } catch {
          // Offline fallback: keep local state until server responds
        } finally {
          if (isMounted) {
            setIsSyncingSession(false);
            setAuthReady(true);
          }
        }
        return;
      }

      if (isMounted) {
        setIsSyncingSession(false);
        setAuthReady(true);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [clearLocalSession, exchangeFirebaseSession]);

  // Cross-tab browser storage synchronization
  React.useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key !== TOKEN_KEY &&
        event.key !== USER_KEY &&
        event.key !== AUTH_MODE_KEY
      ) {
        return;
      }
      const nextToken = localStorage.getItem(TOKEN_KEY);
      const nextUser = readStoredUser();
      setToken(nextToken);
      setUser(nextUser);
      if (!nextToken) {
        syncedFirebaseUidRef.current = null;
        setIsCloudSynced(false);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const logout = React.useCallback(() => {
    clearLocalSession();
    setIsCloudSynced(false);
    if (auth.currentUser) {
      void signOut(auth).catch(() => {});
    }
  }, [clearLocalSession]);

  const signInWithGoogle = React.useCallback(async (): Promise<GoogleSignInOutcome> => {
    explicitAuthInFlightRef.current = true;
    let holdForOnboarding = false;
    try {
      let credential;
      try {
        credential = await signInWithPopup(auth, googleAuthProvider);
      } catch (err: any) {
        if (
          err?.code === "auth/popup-closed-by-user" ||
          err?.code === "auth/cancelled-popup-request"
        ) {
          return { status: "cancelled" };
        }
        if (err?.code === "auth/popup-blocked") {
          throw new Error(
            "Sign-in popup was blocked by your browser. Please allow popups and try again."
          );
        }
        throw new Error(err?.message || "Google sign-in failed. Please try again.");
      }

      // Ensure auth token is ready before checking Firestore for an existing profile
      await credential.user.getIdToken();
      const existingProfile = await getExistingUserProfileFromFirestore(credential.user);
      const decision = resolveGoogleSignInDecision({
        existingProfile,
        displayName: credential.user.displayName,
        email: credential.user.email,
      });

      if (decision.kind === "needs_onboarding") {
        pendingGoogleUserRef.current = credential.user;
        holdForOnboarding = true;
        return {
          status: "needs_onboarding",
          suggestedName: decision.suggestedName,
          email: decision.email,
        };
      }

      // Returning Google user: sign straight in without asking for Name or Role again
      const promise = exchangeFirebaseSession(credential.user, {
        forceRefreshToken: false,
      });
      activeSyncPromiseRef.current = promise;
      try {
        const result = await promise;
        return { status: "signed_in", result };
      } finally {
        activeSyncPromiseRef.current = null;
      }
    } finally {
      if (!holdForOnboarding) {
        explicitAuthInFlightRef.current = false;
      }
    }
  }, [exchangeFirebaseSession]);

  const completeGoogleOnboarding = React.useCallback(
    async (input: { name: string; role: string }): Promise<GoogleSignInResult> => {
      const fbUser = pendingGoogleUserRef.current || auth.currentUser;
      if (!fbUser) {
        throw new Error("Google sign-in session expired. Please click Continue with Google again.");
      }

      explicitAuthInFlightRef.current = true;
      try {
        const trimmedName = input.name.trim();
        if (trimmedName && fbUser.displayName !== trimmedName) {
          await updateProfile(fbUser, { displayName: trimmedName }).catch(() => {});
        }

        const promise = exchangeFirebaseSession(fbUser, {
          preferredRole: input.role,
          displayNameOverride: trimmedName || undefined,
          forceRefreshToken: Boolean(trimmedName),
        });
        activeSyncPromiseRef.current = promise;
        try {
          const result = await promise;
          pendingGoogleUserRef.current = null;
          return result;
        } finally {
          activeSyncPromiseRef.current = null;
        }
      } finally {
        explicitAuthInFlightRef.current = false;
      }
    },
    [exchangeFirebaseSession]
  );

  const cancelGoogleOnboarding = React.useCallback(async () => {
    pendingGoogleUserRef.current = null;
    explicitAuthInFlightRef.current = false;
    if (auth.currentUser && !localStorage.getItem(TOKEN_KEY)) {
      await signOut(auth).catch(() => {});
    }
  }, []);

  const signInWithEmail = React.useCallback(
    async (rawEmail: string, rawPassword: string): Promise<EmailAuthResult> => {
      const email = rawEmail.trim().toLowerCase();
      const password = rawPassword.trim();

      let firebaseErrorCode: string | undefined;

      // Try Firebase Cloud Auth first for non-demo accounts so credentials work across all systems
      if (!isBuiltInDemoEmail(email)) {
        explicitAuthInFlightRef.current = true;
        try {
          const cred = await signInWithEmailAndPassword(auth, email, password);
          const promise = exchangeFirebaseSession(cred.user, {
            forceRefreshToken: false,
          });
          activeSyncPromiseRef.current = promise;
          try {
            const synced = await promise;
            return {
              user: synced.user,
              cloudSynced: true,
              hydrated: synced.hydrated,
            };
          } finally {
            activeSyncPromiseRef.current = null;
          }
        } catch (err: any) {
          firebaseErrorCode = err?.code as string | undefined;
          const classified = classifyEmailSignInError(firebaseErrorCode);
          if (classified.action === "stop_with_error") {
            throw new Error(classified.userMessage);
          }
        } finally {
          explicitAuthInFlightRef.current = false;
        }
      }

      // Fall back to local backend authentication (built-in demo accounts or pre-existing local records)
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({}));

      if (!res.ok || !body?.token || !body?.user) {
        if (firebaseErrorCode) {
          const classified = classifyEmailSignInError(firebaseErrorCode);
          const authErr = new Error(classified.userMessage) as Error & {
            providerDisabled?: boolean;
          };
          if (classified.providerDisabled) {
            authErr.providerDisabled = true;
          }
          throw authErr;
        }
        throw new Error(
          body?.detail || body?.error || "Invalid email or password."
        );
      }

      login(body.token, body.user, "local");

      // Automatically migrate verified local accounts to Firebase Auth if Email/Password is enabled
      if (shouldAutoMigrateLocalAccount(email, firebaseErrorCode)) {
        explicitAuthInFlightRef.current = true;
        try {
          const created = await createUserWithEmailAndPassword(auth, email, password);
          if (body.user?.name) {
            await updateProfile(created.user, { displayName: body.user.name }).catch(
              () => {}
            );
          }
          void sendEmailVerification(created.user).catch(() => {});
          const promise = exchangeFirebaseSession(created.user, {
            preferredRole: body.user?.role,
            displayNameOverride: body.user?.name,
            forceRefreshToken: true,
          });
          activeSyncPromiseRef.current = promise;
          try {
            const synced = await promise;
            return {
              user: synced.user,
              cloudSynced: true,
              emailVerificationSent: true,
              hydrated: synced.hydrated,
            };
          } finally {
            activeSyncPromiseRef.current = null;
          }
        } catch {
          // Keep authenticated local session active if migration fails
        } finally {
          explicitAuthInFlightRef.current = false;
        }
      }

      return {
        user: body.user,
        cloudSynced: false,
        localOnlyReason:
          firebaseErrorCode === "auth/operation-not-allowed"
            ? "password_provider_disabled"
            : undefined,
      };
    },
    [exchangeFirebaseSession, login]
  );

  const registerWithEmail = React.useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      role: string;
    }): Promise<EmailAuthResult> => {
      const name = input.name.trim();
      const email = input.email.trim().toLowerCase();
      const password = input.password.trim();
      const role = input.role;

      let providerDisabled = false;

      // Attempt Firebase Auth registration first so credentials persist across all systems
      explicitAuthInFlightRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name }).catch(() => {});
        void sendEmailVerification(cred.user).catch(() => {});

        const promise = exchangeFirebaseSession(cred.user, {
          preferredRole: role,
          displayNameOverride: name,
          forceRefreshToken: true,
        });
        activeSyncPromiseRef.current = promise;
        try {
          const synced = await promise;
          return {
            user: synced.user,
            cloudSynced: true,
            emailVerificationSent: true,
            hydrated: synced.hydrated,
          };
        } finally {
          activeSyncPromiseRef.current = null;
        }
      } catch (err: any) {
        const code = err?.code as string | undefined;
        if (code === "auth/email-already-in-use") {
          throw new Error(
            "An account with this email already exists. Please sign in on the Login page or use Forgot password."
          );
        }
        if (code === "auth/weak-password") {
          throw new Error("Passcode must be at least 6 characters.");
        }
        if (code === "auth/invalid-email") {
          throw new Error("Please enter a valid clinical email address.");
        }
        if (
          code === "auth/operation-not-allowed" ||
          code === "auth/admin-restricted-operation"
        ) {
          providerDisabled = true;
        } else if (code) {
          throw new Error(err?.message || "Could not register account in Cloud Auth.");
        } else {
          throw err;
        }
      } finally {
        explicitAuthInFlightRef.current = false;
      }

      // Fallback to local backend registration if Email/Password isn't enabled in Firebase Console yet
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.token || !body?.user) {
        throw new Error(
          body?.detail || body?.error || "An error occurred during registration."
        );
      }

      login(body.token, body.user, "local");
      return {
        user: body.user,
        cloudSynced: false,
        localOnlyReason: providerDisabled ? "password_provider_disabled" : undefined,
      };
    },
    [exchangeFirebaseSession, login]
  );

  const sendPasswordReset = React.useCallback(
    async (rawEmail: string): Promise<PasswordResetOutcome> => {
      const validation = validateResetEmail(rawEmail);
      if (!validation.valid) {
        return {
          sent: false,
          message: validation.error || "Please enter a valid clinical email address.",
        };
      }

      try {
        await sendPasswordResetEmail(auth, validation.normalizedEmail);
        return {
          sent: true,
          message: `If an account is registered for ${validation.normalizedEmail}, a password reset link has been sent. Please check your inbox and spam folder.`,
        };
      } catch (err: any) {
        return mapPasswordResetError(err?.code, validation.normalizedEmail);
      }
    },
    []
  );

  const switchRole = React.useCallback(
    async (newRole: string) => {
      const roleEmailMap: Record<string, string> = {
        intern: "intern@test.com",
        junior: "jr@test.com",
        consultant: "consultant@test.com",
        admin: "admin@test.com",
      };
      const email = roleEmailMap[newRole] || "admin@test.com";

      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: "password123" }),
        });
        if (res.ok) {
          const data = await res.json();
          login(data.token, data.user, "local");
          return;
        }
      } catch {
        // fallback if offline
      }

      setUser((prev) => {
        const updated: User = prev
          ? { ...prev, role: newRole as any }
          : {
              id: 1,
              name: "Test User",
              email,
              role: newRole as any,
              createdAt: new Date().toISOString(),
            };
        localStorage.setItem(USER_KEY, JSON.stringify(updated));
        return updated;
      });
    },
    [login]
  );

  const value = React.useMemo(
    () => ({
      user,
      token,
      authReady,
      isSyncingSession,
      isCloudSynced,
      login,
      logout,
      signInWithGoogle,
      completeGoogleOnboarding,
      cancelGoogleOnboarding,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      switchRole,
      isAuthenticated: !!token,
    }),
    [
      user,
      token,
      authReady,
      isSyncingSession,
      isCloudSynced,
      login,
      logout,
      signInWithGoogle,
      completeGoogleOnboarding,
      cancelGoogleOnboarding,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      switchRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
