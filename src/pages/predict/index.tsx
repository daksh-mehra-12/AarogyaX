import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { AmrAntibiogramView } from "@/components/amr-antibiogram-view";
import { AmrCaseCollectionForm } from "@/components/amr-case-collection-form";
import { Biohazard, ArrowLeft, Cpu, TableProperties } from "lucide-react";

export default function PredictAndAntibiogramPage() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<"antibiogram" | "predict">(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("tab") === "predict" ? "predict" : "antibiogram";
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (tabParam === "predict") {
      setActiveTab("predict");
    } else if (tabParam === "antibiogram") {
      setActiveTab("antibiogram");
    }
  }, []);

  const handleTabSwitch = (tab: "antibiogram" | "predict") => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState({}, "", `${url.pathname}?${url.searchParams.toString()}`);
  };

  return (
    <div data-testid="predict-antibiogram-page" className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Reports & Exports", href: "/reports" },
          {
            label:
              activeTab === "antibiogram"
                ? "AMR Antibiogram & Surveillance Matrix"
                : "AMR Laboratory Case Collection & Predictor",
          },
        ]}
      />

      {/* Top Navigation & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLocation("/reports")}
            data-testid="back-to-reports-btn"
            className="h-9 text-xs font-semibold gap-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Reports
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Biohazard className="h-5 w-5 text-primary" />
              {activeTab === "antibiogram"
                ? "AMR Antibiogram & Surveillance Matrix View"
                : "AMR Laboratory Collection & Resistance Predictor"}
            </h1>
          </div>
        </div>

        {/* Interactive Segmented Control */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-muted border border-border self-start sm:self-auto">
          <button
            type="button"
            data-testid="tab-antibiogram-matrix"
            onClick={() => handleTabSwitch("antibiogram")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === "antibiogram"
                ? "bg-card text-foreground shadow-xs border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <TableProperties className="h-3.5 w-3.5 text-primary" />
            <span>Antibiogram Matrix View</span>
          </button>
          <button
            type="button"
            data-testid="tab-amr-predictor"
            onClick={() => handleTabSwitch("predict")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === "predict"
                ? "bg-card text-foreground shadow-xs border border-border/60"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-teal-500" />
            <span>AMR Lab Collection &amp; Predictor</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      {activeTab === "antibiogram" ? (
        <AmrAntibiogramView />
      ) : (
        <AmrCaseCollectionForm onCancel={() => handleTabSwitch("antibiogram")} />
      )}
    </div>
  );
}
