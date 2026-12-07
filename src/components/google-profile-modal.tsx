import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Shield, Stethoscope, UserCheck, GraduationCap } from "lucide-react";
import type { AppRole } from "@/lib/access";

const RBAC_ROLES: {
  value: AppRole;
  label: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: "admin",
    label: "System Administrator",
    description: "Hospital governance, global reports, and stewardship policy.",
    Icon: Shield,
  },
  {
    value: "consultant",
    label: "Consultant Specialist",
    description: "Full clinical cases, AMR predictions, stewardship, and department reports.",
    Icon: Stethoscope,
  },
  {
    value: "junior",
    label: "Junior Resident (JR)",
    description: "Patient intake, clinical cases, AMR records, and view-only stewardship.",
    Icon: UserCheck,
  },
  {
    value: "intern",
    label: "Intern Doctor",
    description: "Patient intake, AMR predictions, and scoped personal cases.",
    Icon: GraduationCap,
  },
];

interface GoogleProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName?: string;
  initialRole?: AppRole;
  email?: string;
  pending?: boolean;
  onConfirm: (data: { name: string; role: AppRole }) => Promise<void> | void;
}

export function GoogleProfileModal({
  open,
  onOpenChange,
  initialName = "",
  initialRole = "consultant",
  email = "",
  pending = false,
  onConfirm,
}: GoogleProfileModalProps) {
  const [name, setName] = React.useState(initialName);
  const [role, setRole] = React.useState<AppRole>(initialRole);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setName(initialName);
      setRole(initialRole);
      setError(null);
    }
  }, [open, initialName, initialRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Please enter your full practitioner name (at least 2 characters).");
      return;
    }
    setError(null);
    await onConfirm({ name: trimmed, role });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#061325] border border-cyan-500/30 text-slate-100 sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-white">
            Complete Your Clinical Profile
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-400">
            {email
              ? `First-time Google sign-in for ${email}. Confirm your name and clinical role once to create your account.`
              : "First-time Google sign-in. Confirm your name and clinical role once to create your account."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="google-practitioner-name"
              className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase block"
            >
              Full Practitioner Name
            </label>
            <Input
              id="google-practitioner-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Dr. Priya Sharma"
              autoComplete="name"
              disabled={pending}
              className="bg-[#091728]/90 border-slate-700/60 text-white placeholder:text-slate-500 rounded-lg h-10 text-xs px-3 focus:border-[#00d2b4] focus:ring-1 focus:ring-[#00d2b4]/50"
            />
          </div>

          <fieldset className="space-y-2" disabled={pending}>
            <legend className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
              Select Clinical Role
            </legend>
            <div className="grid grid-cols-1 gap-2">
              {RBAC_ROLES.map((item) => {
                const Icon = item.Icon;
                const selected = role === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRole(item.value)}
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors flex items-start gap-2.5 cursor-pointer ${
                      selected
                        ? "border-[#00d2b4] bg-[#00d2b4]/12 text-white"
                        : "border-slate-800 bg-[#091728]/70 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        selected ? "text-[#00d2b4]" : "text-slate-400"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-tight">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => onOpenChange(false)}
              className="text-slate-300 hover:text-white hover:bg-slate-800/80 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className="bg-gradient-to-r from-[#00b4d8] to-[#00d2b4] hover:brightness-110 text-slate-950 font-bold text-xs cursor-pointer flex items-center justify-center gap-2"
            >
              {pending ? (
                <>
                  <span className="h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>Complete Setup &amp; Sign In</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
