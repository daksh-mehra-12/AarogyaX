import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Eye,
  EyeOff,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { DoctorLiveWallpaper } from "@/components/doctor-live-wallpaper";
import { GoogleProfileModal } from "@/components/google-profile-modal";
import { FIREBASE_AUTH_PROVIDERS_URL } from "@/lib/firebase";
import type { AppRole } from "@/lib/access";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid clinical email address"),
  password: z.string().min(1, "Password is required"),
});

export default function Login() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [googleModalOpen, setGoogleModalOpen] = React.useState(false);
  const [googleOnboardingMeta, setGoogleOnboardingMeta] = React.useState<{
    suggestedName: string;
    email: string;
  }>({ suggestedName: "", email: "" });
  const [googlePending, setGooglePending] = React.useState(false);
  const [emailPending, setEmailPending] = React.useState(false);
  const [loginError, setLoginError] = React.useState<string | null>(null);
  const [loginProviderDisabled, setLoginProviderDisabled] = React.useState(false);

  // Forgot Password dialog state
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetEmail, setResetEmail] = React.useState("");
  const [resetPending, setResetPending] = React.useState(false);
  const [resetFeedback, setResetFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const {
    signInWithGoogle,
    completeGoogleOnboarding,
    cancelGoogleOnboarding,
    signInWithEmail,
    sendPasswordReset,
    isAuthenticated,
    authReady,
  } = useAuth();
  const { toast } = useToast();

  React.useEffect(() => {
    if (authReady && isAuthenticated) {
      setLocation("/dashboard");
    }
  }, [authReady, isAuthenticated, setLocation]);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const handleOpenReset = () => {
    setResetEmail(form.getValues("email") || "");
    setResetFeedback(null);
    setResetOpen(true);
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetPending(true);
    setResetFeedback(null);
    try {
      const outcome = await sendPasswordReset(resetEmail);
      setResetFeedback({
        type: outcome.sent ? "success" : "error",
        message: outcome.message,
      });
      if (outcome.sent) {
        toast({
          title: "Recovery Email Requested",
          description: outcome.message,
        });
      }
    } finally {
      setResetPending(false);
    }
  };

  const finishGoogleSignIn = (result: {
    user: { name: string; role: string };
    hydrated: {
      patients: number;
      cases: number;
      amrRecords: number;
      adrReports: number;
    } | null;
  }) => {
    const syncedTotal = result.hydrated
      ? result.hydrated.patients +
        result.hydrated.cases +
        result.hydrated.amrRecords +
        result.hydrated.adrReports
      : 0;
    toast({
      title: "Signed In with Google",
      description:
        syncedTotal > 0
          ? `Welcome ${result.user.name} (${result.user.role.toUpperCase()})! Synced ${syncedTotal} clinical records.`
          : `Welcome ${result.user.name}! Signed in as ${result.user.role.toUpperCase()}.`,
    });
    setLocation("/dashboard");
  };

  const handleGoogleClick = async () => {
    setGooglePending(true);
    setLoginError(null);
    setLoginProviderDisabled(false);
    try {
      const outcome = await signInWithGoogle();
      if (outcome.status === "cancelled") return;
      if (outcome.status === "needs_onboarding") {
        setGoogleOnboardingMeta({
          suggestedName: outcome.suggestedName,
          email: outcome.email,
        });
        setGoogleModalOpen(true);
        return;
      }
      finishGoogleSignIn(outcome.result);
    } catch (err: any) {
      const msg = err?.message || "Could not complete Google sign-in.";
      setLoginError(msg);
      toast({
        title: "Google Sign-In Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setGooglePending(false);
    }
  };

  const handleGoogleConfirm = async (profile: {
    name: string;
    role: AppRole;
  }) => {
    setGooglePending(true);
    setLoginError(null);
    try {
      const result = await completeGoogleOnboarding(profile);
      setGoogleModalOpen(false);
      finishGoogleSignIn(result);
    } catch (err: any) {
      const msg = err?.message || "Could not complete Google sign-in.";
      setLoginError(msg);
      toast({
        title: "Google Sign-In Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setGooglePending(false);
    }
  };

  const onSubmit = async (data: z.infer<typeof loginSchema>) => {
    setEmailPending(true);
    setLoginError(null);
    setLoginProviderDisabled(false);
    try {
      const res = await signInWithEmail(data.email, data.password);
      const syncedTotal = res.hydrated
        ? res.hydrated.patients +
          res.hydrated.cases +
          res.hydrated.amrRecords +
          res.hydrated.adrReports
        : 0;
      toast({
        title: "Clinical Access Granted",
        description:
          syncedTotal > 0
            ? `Welcome ${res.user.name}! Synced ${syncedTotal} clinical records across devices.`
            : `Welcome ${res.user.name}! Logged in as ${res.user.role.toUpperCase()}.`,
      });
      setLocation("/dashboard");
    } catch (err: any) {
      const msg = err?.message || "Invalid email or password.";
      setLoginError(msg);
      setLoginProviderDisabled(Boolean(err?.providerDisabled));
      toast({
        title: "Authentication Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setEmailPending(false);
    }
  };

  return (
    <DoctorLiveWallpaper>
      <div className="w-full max-w-[380px] sm:max-w-[410px] mx-auto my-auto flex flex-col items-center">
        {/* Aarogya X Brand Emblem */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="relative mb-3">
            <div className="h-20 w-20 rounded-full bg-gradient-to-tr from-[#00b4d8] to-[#00d2b4] p-[2.5px] shadow-[0_0_35px_rgba(0,210,180,0.65)] flex items-center justify-center overflow-hidden">
              <img
                src="/logo.jpg"
                alt="Aarogya X Logo"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-slate-950 border border-teal-400/60 flex items-center gap-1 shadow-md">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-ping" />
              <span className="text-[8.5px] font-bold text-teal-300">AI</span>
            </div>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white flex items-center justify-center gap-1">
            <span>Aarogya</span>
            <span className="text-[#00e5ff] drop-shadow-[0_0_15px_rgba(0,229,255,0.7)]">
              X
            </span>
          </h1>
          <p className="text-[10px] tracking-[0.16em] text-[#00d2b4] font-semibold uppercase mt-1">
            AI-BASED ANTIBIOTIC RESISTANCE PREDICTION
          </p>
        </div>

        {/* Glassmorphic Login Card */}
        <div className="w-full backdrop-blur-2xl bg-[#040d1a]/85 border border-cyan-500/25 rounded-2xl p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.85)] relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#00b4d8] via-[#00d2b4] to-[#38bdf8] shadow-[0_0_15px_rgba(0,210,180,0.6)]" />

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
                      Email Address
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="doctor@hospital.com"
                        autoComplete="email"
                        className="bg-[#091728]/90 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-10 text-xs px-3 focus:border-[#00d2b4] focus:ring-1 focus:ring-[#00d2b4]/50 transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-rose-400 text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <FormLabel className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
                        Password
                      </FormLabel>
                      <button
                        type="button"
                        onClick={handleOpenReset}
                        className="text-[11px] font-medium text-[#00d2b4] hover:text-[#38bdf8] hover:underline transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          autoComplete="current-password"
                          className="bg-[#091728]/90 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-10 text-xs px-3 pr-10 focus:border-[#00d2b4] focus:ring-1 focus:ring-[#00d2b4]/50 transition-colors"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          title={showPassword ? "Hide password" : "Show password"}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-1"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage className="text-rose-400 text-xs" />
                  </FormItem>
                )}
              />

              {loginError && (
                <div
                  role="alert"
                  className="flex flex-col gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-[11.5px] text-rose-200 leading-relaxed"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                  {loginProviderDisabled && (
                    <a
                      href={FIREBASE_AUTH_PROVIDERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 hover:underline pl-6"
                    >
                      <span>Open Firebase Console → Enable Email/Password</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  )}
                </div>
              )}

              <Button
                type="submit"
                disabled={emailPending || googlePending}
                className="w-full bg-gradient-to-r from-[#00b4d8] to-[#00d2b4] hover:brightness-110 text-slate-950 font-bold tracking-wider py-2.5 rounded-lg shadow-[0_0_25px_rgba(0,210,180,0.45)] transition-all cursor-pointer text-xs mt-3 uppercase"
              >
                {emailPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    Signing In...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-1.5">
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </Button>
            </form>
          </Form>

          {/* Divider + Google Sign-In at the bottom */}
          <div className="relative flex items-center py-4">
            <div className="flex-grow border-t border-slate-800" />
            <span className="shrink mx-3 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              Or
            </span>
            <div className="flex-grow border-t border-slate-800" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={googlePending || emailPending}
            onClick={handleGoogleClick}
            className="w-full bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 font-semibold h-10 rounded-lg shadow-sm transition-all cursor-pointer text-xs flex items-center justify-center gap-2.5"
          >
            {googlePending && !googleModalOpen ? (
              <>
                <span className="h-3.5 w-3.5 border-2 border-slate-800 border-t-transparent rounded-full animate-spin" />
                <span>Connecting Google...</span>
              </>
            ) : (
              <>
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </Button>

          {/* Need an account? Register here */}
          <div className="mt-5 text-center text-xs text-slate-400 border-t border-slate-800/80 pt-4">
            Need an account?{" "}
            <Link
              href="/register"
              className="text-[#00d2b4] font-semibold hover:text-[#38bdf8] hover:underline transition-colors ml-1"
            >
              Register here
            </Link>
          </div>
        </div>
      </div>

      {/* First-Time Google Onboarding Dialog (skipped automatically for returning accounts) */}
      <GoogleProfileModal
        open={googleModalOpen}
        onOpenChange={(open) => {
          setGoogleModalOpen(open);
          if (!open) {
            void cancelGoogleOnboarding();
          }
        }}
        initialName={googleOnboardingMeta.suggestedName}
        email={googleOnboardingMeta.email}
        pending={googlePending}
        onConfirm={handleGoogleConfirm}
      />

      {/* Firebase Auth Password Recovery Dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="bg-[#061325] border border-cyan-500/30 text-slate-100 sm:max-w-[410px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-white">
              <KeyRound className="h-4 w-4 text-[#00d2b4]" />
              Reset Account Password
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Enter your clinical email address and we will send a Firebase
              password recovery link so you can sign in consistently on any
              device.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handlePasswordResetSubmit}
            className="space-y-4 pt-1"
            noValidate
          >
            <div className="space-y-1.5">
              <label
                htmlFor="reset-email-input"
                className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase block"
              >
                Registered Clinical Email
              </label>
              <Input
                id="reset-email-input"
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="doctor@hospital.com"
                autoComplete="email"
                disabled={resetPending}
                className="bg-[#091728]/90 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-10 text-xs px-3 focus:border-[#00d2b4] focus:ring-1 focus:ring-[#00d2b4]/50"
              />
            </div>

            {resetFeedback && (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed ${
                  resetFeedback.type === "success"
                    ? "border-teal-500/40 bg-teal-500/10 text-teal-200"
                    : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                }`}
              >
                {resetFeedback.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-400 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                )}
                <span>{resetFeedback.message}</span>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={resetPending}
                onClick={() => setResetOpen(false)}
                className="text-slate-300 hover:text-white hover:bg-slate-800/80 text-xs cursor-pointer"
              >
                Close
              </Button>
              <Button
                type="submit"
                disabled={resetPending}
                className="bg-gradient-to-r from-[#00b4d8] to-[#00d2b4] hover:brightness-110 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {resetPending ? (
                  <span className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    Sending Link...
                  </span>
                ) : (
                  "Send Reset Link"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </DoctorLiveWallpaper>
  );
}
