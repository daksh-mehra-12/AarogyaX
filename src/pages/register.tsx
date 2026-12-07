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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Eye,
  EyeOff,
  UserPlus,
  Shield,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { DoctorLiveWallpaper } from "@/components/doctor-live-wallpaper";
import { GoogleProfileModal } from "@/components/google-profile-modal";
import { FIREBASE_AUTH_PROVIDERS_URL } from "@/lib/firebase";
import type { AppRole } from "@/lib/access";

const registerSchema = z.object({
  name: z.string().min(2, "Full name is required"),
  email: z.string().email("Please enter a valid clinical email address"),
  password: z.string().min(6, "Passcode must be at least 6 characters"),
  role: z.enum(["admin", "intern", "junior", "consultant"]),
});

export default function Register() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [googleModalOpen, setGoogleModalOpen] = React.useState(false);
  const [googleOnboardingMeta, setGoogleOnboardingMeta] = React.useState<{
    suggestedName: string;
    email: string;
  }>({ suggestedName: "", email: "" });
  const [googlePending, setGooglePending] = React.useState(false);
  const [emailPending, setEmailPending] = React.useState(false);
  const [registerError, setRegisterError] = React.useState<string | null>(null);
  const [localOnlyNoticeOpen, setLocalOnlyNoticeOpen] = React.useState(false);

  const {
    signInWithGoogle,
    completeGoogleOnboarding,
    cancelGoogleOnboarding,
    registerWithEmail,
  } = useAuth();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", role: "intern" },
  });

  const handleGoogleClick = async () => {
    setGooglePending(true);
    setRegisterError(null);
    try {
      const outcome = await signInWithGoogle();
      if (outcome.status === "cancelled") return;
      if (outcome.status === "needs_onboarding") {
        setGoogleOnboardingMeta({
          suggestedName: form.getValues("name").trim() || outcome.suggestedName,
          email: outcome.email,
        });
        setGoogleModalOpen(true);
        return;
      }
      toast({
        title: "Signed In with Google",
        description: `Welcome back ${outcome.result.user.name}! Signed in as ${outcome.result.user.role.toUpperCase()}.`,
      });
      setLocation("/dashboard");
    } catch (error: any) {
      const msg = error?.message || "Could not enroll with Google.";
      setRegisterError(msg);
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
    setRegisterError(null);
    try {
      const result = await completeGoogleOnboarding(profile);
      setGoogleModalOpen(false);
      toast({
        title: "Practitioner Enrolled",
        description: `Welcome ${result.user.name}! Signed in as ${result.user.role.toUpperCase()}.`,
      });
      setLocation("/dashboard");
    } catch (error: any) {
      const msg = error?.message || "Could not enroll with Google.";
      setRegisterError(msg);
      toast({
        title: "Google Enrollment Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setGooglePending(false);
    }
  };

  const onSubmit = async (data: z.infer<typeof registerSchema>) => {
    setEmailPending(true);
    setRegisterError(null);
    try {
      const res = await registerWithEmail({
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role,
      });
      if (res.localOnlyReason === "password_provider_disabled") {
        setLocalOnlyNoticeOpen(true);
        return;
      }
      toast({
        title: "Cloud Practitioner Enrolled",
        description: `Welcome ${res.user.name}! Your credentials are saved in Firebase Cloud Auth across devices.`,
      });
      setLocation("/dashboard");
    } catch (error: any) {
      const msg = error?.message || "An error occurred during registration.";
      setRegisterError(msg);
      toast({
        title: "Registration Failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setEmailPending(false);
    }
  };

  return (
    <DoctorLiveWallpaper>
      <div className="w-full max-w-[380px] sm:max-w-[420px] mx-auto my-auto flex flex-col items-center">
        {/* Aarogya X Brand Emblem */}
        <div className="flex flex-col items-center text-center mb-4">
          <div className="relative mb-2">
            <div className="h-16 w-16 rounded-full bg-gradient-to-tr from-[#00b4d8] to-[#00d2b4] p-[2px] shadow-[0_0_25px_rgba(0,210,180,0.55)] flex items-center justify-center overflow-hidden">
              <img
                src="/logo.jpg"
                alt="Aarogya X Logo"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-white flex items-center justify-center gap-1">
            <span>Aarogya</span>
            <span className="text-[#00e5ff] drop-shadow-[0_0_15px_rgba(0,229,255,0.7)]">
              X
            </span>
          </h1>
          <p className="text-[10px] tracking-[0.16em] text-[#00d2b4] font-semibold uppercase mt-0.5">
            PRACTITIONER ONBOARDING PORTAL
          </p>
        </div>

        {/* Glassmorphic Registration Card */}
        <div className="w-full backdrop-blur-2xl bg-[#040d1a]/85 border border-cyan-500/25 rounded-2xl p-6 shadow-[0_20px_60px_rgba(0,0,0,0.85)] relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#00b4d8] via-[#00d2b4] to-[#38bdf8] shadow-[0_0_15px_rgba(0,210,180,0.6)]" />

          <div className="mb-3.5 text-center">
            <h2 className="text-base font-bold text-white tracking-wide">
              Register New Practitioner
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Create your isolated practitioner workspace.
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-semibold text-slate-200">
                      Full Practitioner Name
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Dr. Priya Sharma"
                        className="bg-slate-900/80 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-9.5 text-xs px-3 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-rose-400 text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-semibold text-slate-200">
                      Clinical Email
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="priya.sharma@hospital.org"
                        className="bg-slate-900/80 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-9.5 text-xs px-3 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-colors"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-rose-400 text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-semibold text-slate-200">
                      Clinical Department Role
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="bg-slate-900/80 border-slate-700/60 text-white focus:border-cyan-400 rounded-lg h-9.5 text-xs">
                          <SelectValue placeholder="Select clinical role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-slate-950 border-cyan-500/30 text-white shadow-2xl">
                        <SelectItem value="admin">
                          🛡️ System Administrator
                        </SelectItem>
                        <SelectItem value="consultant">
                          🩺 Consultant Specialist
                        </SelectItem>
                        <SelectItem value="junior">
                          👨‍⚕️ Junior Resident (JR)
                        </SelectItem>
                        <SelectItem value="intern">🎓 Intern Doctor</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-rose-400 text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormLabel className="text-xs font-semibold text-slate-200">
                      Passcode (minimum 6 characters)
                    </FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          className="bg-slate-900/80 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-9.5 text-xs px-3 pr-10 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-colors"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          title={
                            showPassword ? "Hide password" : "Show password"
                          }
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

              {registerError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-2.5 text-[11.5px] text-rose-200 leading-relaxed"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  <span>{registerError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={emailPending || googlePending}
                className="w-full bg-gradient-to-r from-teal-400 via-cyan-500 to-blue-500 hover:brightness-110 text-slate-950 font-bold tracking-wide py-2.5 rounded-lg shadow-[0_0_25px_rgba(0,229,255,0.4)] transition-all cursor-pointer text-xs mt-2"
              >
                {emailPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    Enrolling Practitioner...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <UserPlus className="w-4 h-4" />
                    <span>Create Practitioner Account</span>
                  </span>
                )}
              </Button>
            </form>
          </Form>

          {/* Divider + Google Sign-In at the bottom */}
          <div className="relative flex items-center py-3">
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
            className="w-full bg-white hover:bg-slate-100 text-slate-900 border border-slate-200 font-semibold h-9.5 rounded-lg shadow-sm transition-all cursor-pointer text-xs flex items-center justify-center gap-2.5"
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

          <div className="mt-4 text-center text-xs text-slate-400 border-t border-slate-800/80 pt-3">
            Already registered?{" "}
            <Link
              href="/login"
              className="text-cyan-400 font-semibold hover:text-cyan-300 hover:underline transition-colors"
            >
              Sign In to Portal
            </Link>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-2 text-[10.5px] text-slate-400">
          <Shield className="w-3.5 h-3.5 text-cyan-400" />
          <span>Multi-Tenant Isolated Practitioner Workspace</span>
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
        initialRole={form.getValues("role")}
        email={googleOnboardingMeta.email}
        pending={googlePending}
        onConfirm={handleGoogleConfirm}
      />

      {/* Temporary-storage notice shown only if Firebase Email/Password provider is turned off */}
      <Dialog
        open={localOnlyNoticeOpen}
        onOpenChange={(open) => {
          setLocalOnlyNoticeOpen(open);
          if (!open) setLocation("/dashboard");
        }}
      >
        <DialogContent className="bg-[#061325] border border-amber-500/35 text-slate-100 sm:max-w-[430px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-white">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
              Email/Password Cloud Save Is Turned Off
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-300 leading-relaxed pt-1">
              Your account was created for this session only and will{" "}
              <span className="text-amber-300 font-semibold">
                not stay saved after restarts or on other devices
              </span>{" "}
              because the Email/Password sign-in provider is currently disabled
              in your Firebase Console.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-cyan-500/25 bg-slate-900/75 p-3 text-xs text-slate-300 space-y-2">
            <p className="font-semibold text-white">
              How to save Email &amp; Password permanently in Firebase:
            </p>
            <ol className="list-decimal pl-4 space-y-1 text-[11.5px]">
              <li>Open Firebase Console Sign-in Providers below.</li>
              <li>
                Click <span className="text-cyan-300 font-medium">Add new provider → Email/Password</span>.
              </li>
              <li>
                Switch <span className="text-cyan-300 font-medium">Enable</span> ON and click{" "}
                <span className="text-cyan-300 font-medium">Save</span>.
              </li>
            </ol>
            <a
              href={FIREBASE_AUTH_PROVIDERS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-cyan-300 hover:text-cyan-200 font-semibold hover:underline pt-1"
            >
              <span>Open Firebase Sign-in Providers</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              onClick={() => {
                setLocalOnlyNoticeOpen(false);
                setLocation("/dashboard");
              }}
              className="w-full sm:w-auto bg-gradient-to-r from-teal-400 via-cyan-500 to-blue-500 hover:brightness-110 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Continue to Dashboard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DoctorLiveWallpaper>
  );
}
