import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { jsPDF } from "jspdf";
import { getLogoBase64 } from "@/lib/pdf-logo";
import {
  ShieldAlert,
  Download,
  FileSpreadsheet,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Biohazard,
  Activity,
  RefreshCw,
  Plus,
} from "lucide-react";
import {
  AntibiogramRow,
  AwareCategory,
  compileAntibiogramMatrix,
  computeAntibiogramStats,
} from "@/lib/antibiogram-matrix";

export type { AntibiogramRow, AwareCategory };

export async function exportAntibiogramPDF(
  data: AntibiogramRow[],
  filterPathogen = "All",
  filterSpecimen = "All",
  onSuccess?: () => void
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = 297,
    M = 14;
  const CW = W - M * 2;
  const logoBase64 = await getLogoBase64();

  // Header Banner (Teal Medical Theme)
  doc.setFillColor(13, 148, 136); // #0d9488
  doc.rect(0, 0, W, 26, "F");

  let titleX = M;
  if (logoBase64) {
    doc.addImage(logoBase64, "JPEG", M, 3, 20, 20);
    titleX = M + 24;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("AAROGYA X — ANTIMICROBIAL RESISTANCE (AMR) SURVEILLANCE & ANTIBIOGRAM REPORT", titleX, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Aarogya X Clinical Surveillance  |  Department of Clinical Microbiology & Infectious Diseases", titleX, 16);
  doc.text(
    `Generated: ${new Date().toLocaleString("en-IN")}  |  Filtered Organism: ${filterPathogen}  |  Specimen: ${filterSpecimen}`,
    titleX,
    22
  );

  let y = 34;

  // Summary KPI Cards
  const kpiBox = (label: string, value: string, x: number, boxY: number, colorHex: string, sub: string) => {
    const r = parseInt(colorHex.slice(1, 3), 16);
    const g = parseInt(colorHex.slice(3, 5), 16);
    const b = parseInt(colorHex.slice(5, 7), 16);
    doc.setFillColor(r, g, b);
    doc.roundedRect(x, boxY, 62, 18, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(value, x + 5, boxY + 8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(235, 245, 245);
    doc.text(label, x + 5, boxY + 13);
    doc.text(sub, x + 5, boxY + 16.5);
  };

  const totalIsolates = data.reduce((acc, r) => acc + r.isolates, 0);
  const avgSusceptible = data.length ? Math.round(data.reduce((acc, r) => acc + r.susceptiblePct, 0) / data.length) : 0;
  const avgResistant = data.length ? Math.round(data.reduce((acc, r) => acc + r.resistantPct, 0) / data.length) : 0;
  const reserveDrugsCount = data.filter((d) => d.aware === "Reserve").length;

  kpiBox("Total Audited Isolates", `${totalIsolates.toLocaleString()}`, M, y, "#0d9488", "Clinical specimens evaluated");
  kpiBox("Hospital Susceptibility Rate", `${avgSusceptible}% Avg`, M + 68, y, "#10b981", "Overall in-vitro sensitive");
  kpiBox("Critical Resistance Rate", `${avgResistant}% Avg`, M + 136, y, "#ef4444", "Resistant / Non-susceptible");
  kpiBox("WHO Reserve Antibiotics", `${reserveDrugsCount} Monitored`, M + 204, y, "#8b5cf6", "Restricted antimicrobial access");
  y += 24;

  // Table Header
  doc.setFillColor(30, 41, 59);
  doc.rect(M, y, CW, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text("Pathogen Organism", M + 3, y + 5.5);
  doc.text("Antibiotic", M + 58, y + 5.5);
  doc.text("AWaRe", M + 104, y + 5.5);
  doc.text("Specimen", M + 122, y + 5.5);
  doc.text("Isolates", M + 144, y + 5.5);
  doc.text("Sens (%)", M + 162, y + 5.5);
  doc.text("Res (%)", M + 180, y + 5.5);
  doc.text("CLSI Breakpoint", M + 198, y + 5.5);
  doc.text("Stewardship Recommendation", M + 236, y + 5.5);
  y += 8;

  // Table Rows
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  if (data.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.rect(M, y, CW, 14, "F");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "No laboratory AMR culture records available. Add AMR tests in the laboratory module to generate cumulative statistics.",
      M + 4,
      y + 8
    );
    y += 18;
  } else {
    data.forEach((row, i) => {
      if (y > 185) {
        doc.addPage();
        y = 15;
      }

      const isEven = i % 2 === 0;
      doc.setFillColor(isEven ? 248 : 255, isEven ? 250 : 255, isEven ? 252 : 255);
      doc.rect(M, y, CW, 7, "F");

      doc.setTextColor(30, 41, 59);
      doc.text(doc.splitTextToSize(row.pathogen, 52)[0] || "", M + 3, y + 5);
      doc.text(row.antibiotic, M + 58, y + 5);

      if (row.aware === "Access") doc.setTextColor(16, 185, 129);
      else if (row.aware === "Watch") doc.setTextColor(245, 158, 11);
      else doc.setTextColor(239, 68, 68);
      doc.text(row.aware, M + 104, y + 5);

      doc.setTextColor(71, 85, 105);
      doc.text(row.specimen, M + 122, y + 5);
      doc.text(String(row.isolates), M + 144, y + 5);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(
        row.susceptiblePct >= 70 ? 16 : 220,
        row.susceptiblePct >= 70 ? 140 : 38,
        row.susceptiblePct >= 70 ? 90 : 38
      );
      doc.text(`${row.susceptiblePct}%`, M + 162, y + 5);

      doc.setTextColor(
        row.resistantPct >= 40 ? 220 : 71,
        row.resistantPct >= 40 ? 38 : 85,
        row.resistantPct >= 40 ? 38 : 105
      );
      doc.text(`${row.resistantPct}%`, M + 180, y + 5);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(row.clsiBreakpoint, M + 198, y + 5);
      doc.text(doc.splitTextToSize(row.clinicalNote, 33)[0] || "", M + 236, y + 5);

      y += 7;
    });
  }

  y = Math.max(y + 4, 192);
  doc.setDrawColor(203, 213, 225);
  doc.line(M, y, W - M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Compliance Statement: Antibiotic therapy should follow local cumulative antibiogram guidance. Reserve agents require antimicrobial stewardship approval within 48h.",
    M,
    y + 4
  );
  doc.text(
    "Page 1 of 1  |  Aarogya X Antimicrobial Surveillance Network  |  Confidential Clinical Intelligence",
    W - M,
    y + 4,
    { align: "right" }
  );

  doc.save(`AarogyaX-AMR-Antibiogram-Report-${new Date().toISOString().split("T")[0]}.pdf`);
  if (onSuccess) onSuccess();
}

export function exportAntibiogramCSV(data: AntibiogramRow[], onSuccess?: () => void) {
  const rows = [
    ["Hospital", "Aarogya X Health System - AMR Surveillance Unit"],
    ["Network", "Aarogya X Decision Support & AMR Surveillance Network"],
    ["Export Date", new Date().toLocaleString("en-IN")],
    [],
    [
      "Pathogen Organism",
      "Target Antibiotic",
      "WHO AWaRe Category",
      "Specimen Type",
      "Audited Isolates",
      "Susceptible (%)",
      "Intermediate (%)",
      "Resistant (%)",
      "CLSI Breakpoint",
      "Clinical Stewardship Note",
    ],
    ...data.map((r) => [
      r.pathogen,
      r.antibiotic,
      r.aware,
      r.specimen,
      r.isolates,
      `${r.susceptiblePct}%`,
      `${r.intermediatePct}%`,
      `${r.resistantPct}%`,
      r.clsiBreakpoint,
      r.clinicalNote,
    ]),
  ];

  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `AarogyaX-AMR-Antibiogram-${new Date().toISOString().split("T")[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  if (onSuccess) onSuccess();
}

export interface AmrAntibiogramViewProps {
  amrRecords?: Array<Record<string, any>>;
  clinicalCases?: Array<Record<string, any>>;
  onRefresh?: () => void;
}

export function AmrAntibiogramView({
  amrRecords: propAmrRecords,
  clinicalCases: propClinicalCases,
  onRefresh,
}: AmrAntibiogramViewProps = {}) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPathogen, setSelectedPathogen] = useState("All");
  const [selectedSpecimen, setSelectedSpecimen] = useState("All");
  const [selectedAware, setSelectedAware] = useState("All");

  // Fetch real database AMR records & cases when not provided by parent
  const {
    data: fetchedAmrData,
    isLoading: amrLoading,
    refetch: refetchAmr,
  } = useQuery({
    queryKey: ["antibiogram-amr-records"],
    enabled: !propAmrRecords,
    queryFn: async () => {
      const token = localStorage.getItem("aarogya_token");
      const res = await fetch("/api/amr-records?limit=100", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return { records: [], total: 0 };
      return res.json();
    },
    staleTime: 0,
    refetchOnMount: "always",
  });

  const {
    data: fetchedCasesData,
    isLoading: casesLoading,
    refetch: refetchCases,
  } = useQuery({
    queryKey: ["antibiogram-cases"],
    enabled: !propClinicalCases,
    queryFn: async () => {
      const token = localStorage.getItem("aarogya_token");
      const res = await fetch("/api/cases", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return { cases: [], total: 0 };
      const data = await res.json();
      return Array.isArray(data) ? { cases: data, total: data.length } : data;
    },
    staleTime: 0,
    refetchOnMount: "always",
  });

  const activeAmrRecords = propAmrRecords ?? fetchedAmrData?.records ?? [];
  const activeCases = propClinicalCases ?? fetchedCasesData?.cases ?? [];

  const matrixRows = useMemo(
    () => compileAntibiogramMatrix(activeAmrRecords, activeCases),
    [activeAmrRecords, activeCases]
  );

  const pathogensList = useMemo(() => {
    const set = new Set(matrixRows.map((d) => d.pathogen));
    return ["All", ...Array.from(set)];
  }, [matrixRows]);

  const filteredData = useMemo(() => {
    return matrixRows.filter((item) => {
      if (selectedPathogen !== "All" && item.pathogen !== selectedPathogen) return false;
      if (selectedSpecimen !== "All" && item.specimen !== selectedSpecimen && item.specimen !== "All") return false;
      if (selectedAware !== "All" && item.aware !== selectedAware) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.pathogen.toLowerCase().includes(q) ||
          item.antibiotic.toLowerCase().includes(q) ||
          item.clinicalNote.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [matrixRows, searchQuery, selectedPathogen, selectedSpecimen, selectedAware]);

  const stats = useMemo(
    () => computeAntibiogramStats(filteredData, activeAmrRecords.length),
    [filteredData, activeAmrRecords.length]
  );

  const handleRefreshMatrix = async () => {
    if (onRefresh) {
      onRefresh();
    } else {
      await Promise.all([refetchAmr(), refetchCases()]);
    }
    toast({
      title: "Antibiogram Matrix Synchronized",
      description: `Compiled ${matrixRows.length} real drug-pathogen susceptibility rows from ${activeAmrRecords.length} laboratory tests.`,
    });
  };

  const handlePdfExport = async () => {
    await exportAntibiogramPDF(filteredData, selectedPathogen, selectedSpecimen, () => {
      toast({
        title: "AMR Antibiogram PDF Exported",
        description: `Generated official clinical surveillance report (${filteredData.length} drug-pathogen records).`,
      });
    });
  };

  const handleCsvExport = () => {
    exportAntibiogramCSV(filteredData, () => {
      toast({
        title: "AMR Antibiogram CSV Exported",
        description: `Exported ${filteredData.length} records for LIS analysis.`,
      });
    });
  };

  const isLoading = !propAmrRecords && (amrLoading || casesLoading);

  return (
    <div data-testid="amr-antibiogram-matrix-view" className="space-y-6">
      {/* Top Banner with Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 p-5 rounded-xl bg-card border border-border shadow-xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
              <Biohazard className="h-5 w-5 text-primary" /> Hospital AMR Surveillance &amp; Antibiogram Matrix
            </h2>
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-xs font-mono tabular-nums">
              {activeAmrRecords.length} Lab Tests • {matrixRows.length} Pathogen-Drug Pairs
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Compiled strictly from genuine patient laboratory cultures in the system with CLSI M100 breakpoints and WHO AWaRe tiers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshMatrix}
            disabled={isLoading}
            data-testid="refresh-matrix-btn"
            className="h-9 text-xs gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} /> Refresh Matrix
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLocation("/amr/new")}
            data-testid="add-amr-from-matrix-btn"
            className="h-9 text-xs gap-1.5"
          >
            <Plus className="h-3.5 w-3.5 text-primary" /> Add Lab Culture
          </Button>
          <Button variant="outline" size="sm" onClick={handleCsvExport} className="h-9 text-xs">
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Export CSV
          </Button>
          <Button size="sm" onClick={handlePdfExport} className="h-9 text-xs">
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Official PDF
          </Button>
        </div>
      </div>

      {/* KPI Stats Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
              <Activity className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <p data-testid="matrix-total-isolates" className="text-xl font-bold tracking-tight text-foreground tabular-nums">
                {stats.totalIsolates.toLocaleString()}
              </p>
              <p className="text-[11px] text-muted-foreground">Audited Drug-Pathogen Tests ({stats.totalLabTests} Cultures)</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p data-testid="matrix-avg-susceptibility" className="text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
                {stats.avgSusceptibility}%
              </p>
              <p className="text-[11px] text-muted-foreground">Avg In-Vitro Susceptibility</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <p data-testid="matrix-avg-resistance" className="text-xl font-bold tracking-tight text-rose-600 dark:text-rose-400 tabular-nums">
                {stats.avgResistance}%
              </p>
              <p className="text-[11px] text-muted-foreground">Avg Resistance Rate</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-xl font-bold tracking-tight text-purple-600 dark:text-purple-400 tabular-nums">
                {stats.reserveCount}
              </p>
              <p className="text-[11px] text-muted-foreground">Reserve Agents Tracked</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dynamic Priority Pathogen Surveillance Alerts from Live Database */}
      {stats.priorityAlerts.length > 0 && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-2">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
            <AlertTriangle className="h-4 w-4" /> Priority Pathogen Resistance Alerts (Live Database Isolates)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {stats.priorityAlerts.map((alert) => (
              <div key={alert.id} className="p-2.5 rounded bg-card/80 border border-border">
                <span className="font-bold text-foreground">{alert.title}</span>
                <p className="text-[11px] text-muted-foreground mt-0.5">{alert.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-card border border-border space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-primary" /> Filter Surveillance Matrix
          </span>
          <span className="text-xs text-muted-foreground font-mono tabular-nums">
            Showing {filteredData.length} of {matrixRows.length} records
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Pathogen Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">Pathogen Organism</label>
            <Select value={selectedPathogen} onValueChange={setSelectedPathogen}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="All Pathogens" />
              </SelectTrigger>
              <SelectContent>
                {pathogensList.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Specimen Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">Specimen / Infection Site</label>
            <Select value={selectedSpecimen} onValueChange={setSelectedSpecimen}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="All Specimens" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Specimens</SelectItem>
                <SelectItem value="Urine">Urine (UTI)</SelectItem>
                <SelectItem value="Blood">Blood (Bacteremia / Sepsis)</SelectItem>
                <SelectItem value="Respiratory">Respiratory (Sputum / BAL)</SelectItem>
                <SelectItem value="Wound">Wound / Pus Swab</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* WHO AWaRe Filter */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">WHO AWaRe Category</label>
            <Select value={selectedAware} onValueChange={setSelectedAware}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="All AWaRe Tiers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Categories</SelectItem>
                <SelectItem value="Access">Access (First/Second Line)</SelectItem>
                <SelectItem value="Watch">Watch (Restricted / High Resistance Risk)</SelectItem>
                <SelectItem value="Reserve">Reserve (Last-Resort Only)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Search Box */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-muted-foreground">Search Drug / Note</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                data-testid="antibiogram-search-input"
                placeholder="Search pathogen or antibiotic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Antibiogram Table */}
      <Card className="overflow-hidden border border-border shadow-xs">
        <CardHeader className="p-4 border-b border-border bg-muted/20 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-bold text-foreground">
              Cumulative Antibiotic Sensitivity &amp; Resistance Matrix
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              CLSI M100 compliant breakpoints compiled from patient laboratory cultures. Green indicates high susceptibility; red warns of institutional resistance.
            </CardDescription>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 font-semibold text-muted-foreground">
                <th className="p-3">Pathogen</th>
                <th className="p-3">Antibiotic</th>
                <th className="p-3">WHO AWaRe</th>
                <th className="p-3">Specimen</th>
                <th className="p-3 text-center">Isolates</th>
                <th className="p-3 text-center">Susceptible %</th>
                <th className="p-3 text-center">Resistance %</th>
                <th className="p-3">CLSI Breakpoint</th>
                <th className="p-3">Stewardship Guidance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground text-xs">
                    {matrixRows.length === 0
                      ? "No laboratory AMR culture records found yet. Click 'Add Lab Culture' above to log a patient susceptibility profile."
                      : "No antibiogram records found matching the active filters."}
                  </td>
                </tr>
              ) : (
                filteredData.map((row) => {
                  const awareBadge = {
                    Access: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
                    Watch: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
                    Reserve: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30",
                  }[row.aware];

                  return (
                    <tr key={row.id} data-testid="antibiogram-matrix-row" className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 font-semibold text-foreground whitespace-nowrap italic">{row.pathogen}</td>
                      <td className="p-3 font-medium text-foreground whitespace-nowrap">{row.antibiotic}</td>
                      <td className="p-3 whitespace-nowrap">
                        <Badge variant="outline" className={`text-[10px] font-bold ${awareBadge}`}>
                          {row.aware}
                        </Badge>
                      </td>
                      <td className="p-3 text-muted-foreground whitespace-nowrap">{row.specimen}</td>
                      <td className="p-3 text-center font-mono font-medium text-muted-foreground tabular-nums">
                        {row.isolates}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            row.susceptiblePct >= 70 ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"
                          }`}
                        >
                          {row.susceptiblePct}%
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            row.resistantPct >= 40 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"
                          }`}
                        >
                          {row.resistantPct}%
                        </span>
                      </td>
                      <td className="p-3 text-muted-foreground whitespace-nowrap font-mono text-[11px]">
                        {row.clsiBreakpoint}
                      </td>
                      <td className="p-3 text-xs text-muted-foreground max-w-xs leading-relaxed">{row.clinicalNote}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
