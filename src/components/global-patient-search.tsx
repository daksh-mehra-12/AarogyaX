import * as React from "react";
import { useLocation } from "wouter";
import { useListPatients } from "@/api";
import { Search, User, ShieldAlert, ArrowRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { filterGlobalPatients } from "@/lib/global-patient-search";

export function GlobalPatientSearch() {
  const [, setLocation] = useLocation();
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const { data } = useListPatients({ search: undefined });
  const rawPatients = React.useMemo(
    () => (Array.isArray(data?.patients) ? (data.patients as Array<Record<string, any>>) : []),
    [data]
  );

  const results = React.useMemo(
    () => filterGlobalPatients(rawPatients, query, 8),
    [rawPatients, query]
  );

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Close dropdown on click outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Support Ctrl+K / Cmd+K shortcut to focus global patient search
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSelectPatient = (patientId: number) => {
    setOpen(false);
    setQuery("");
    setLocation(`/patients/${patientId}`);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      handleSelectPatient(results[activeIndex].id);
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="global-patient-search"
      className="relative w-full max-w-xs sm:max-w-sm md:max-w-md"
    >
      <div className="relative flex items-center">
        <Search className="absolute left-3 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          data-testid="global-patient-search-input"
          placeholder="Find patient by name or ID (Ctrl+K)..."
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleInputKeyDown}
          className="h-9 w-full rounded-md border border-border bg-background/80 dark:bg-[#181818] pl-8 pr-16 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear patient search"
            className="absolute right-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex absolute right-2.5 items-center gap-0.5 rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground pointer-events-none">
            Ctrl K
          </kbd>
        )}
      </div>

      {open && (
        <div
          data-testid="global-patient-search-results"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-lg border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden"
        >
          <div className="px-3 py-1.5 border-b border-border/60 bg-muted/30 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{query.trim() ? `Matching Patients (${results.length})` : "Quick Patient Directory"}</span>
            <span>Enter to open</span>
          </div>

          {results.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No patient profile matches &ldquo;<strong>{query}</strong>&rdquo;
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-border/40">
              {results.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`global-search-patient-item-${item.id}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectPatient(item.id);
                    }}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? "bg-primary/10 text-foreground" : "hover:bg-accent/60"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-7 w-7 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                        <User className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-foreground truncate">
                            {item.name}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-primary bg-primary/10 px-1.5 py-0.2 rounded border border-primary/20">
                            {item.patientId}
                          </span>
                          {item.amrRisk.isHighRisk && (
                            <Badge
                              variant="outline"
                              className="text-[9px] font-bold px-1.5 py-0 text-rose-600 dark:text-rose-400 border-rose-500/40 bg-rose-500/10 gap-0.5"
                            >
                              <ShieldAlert className="h-2.5 w-2.5" /> High-Risk AMR
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {item.age}y • <span className="capitalize">{item.gender}</span>
                          {item.region ? ` • ${item.region}` : ""}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
