export type AwareCategory = "Access" | "Watch" | "Reserve";

export type SpecimenCategory = "All" | "Urine" | "Blood" | "Respiratory" | "Wound";

export interface AntibiogramRow {
  id: string;
  pathogen: string;
  antibiotic: string;
  aware: AwareCategory;
  specimen: SpecimenCategory;
  isolates: number;
  susceptiblePct: number;
  intermediatePct: number;
  resistantPct: number;
  clsiBreakpoint: string;
  clinicalNote: string;
}

export interface PriorityPathogenAlert {
  id: string;
  title: string;
  detail: string;
  resistantPct: number;
}

export interface AntibiogramSummaryStats {
  totalLabTests: number;
  totalIsolates: number;
  avgSusceptibility: number;
  avgResistance: number;
  reserveCount: number;
  priorityAlerts: PriorityPathogenAlert[];
}

const CLSI_BREAKPOINTS_BY_DRUG: Record<string, string> = {
  amikacin: "S <=16, R >=64 ug/mL (CLSI M100)",
  gentamicin: "S <=4, R >=16 ug/mL (CLSI M100)",
  meropenem: "S <=1, R >=4 ug/mL (CLSI M100)",
  imipenem: "S <=1, R >=4 ug/mL (CLSI M100)",
  ertapenem: "S <=0.5, R >=2 ug/mL (CLSI M100)",
  ciprofloxacin: "S <=0.25, R >=1 ug/mL (CLSI M100)",
  levofloxacin: "S <=0.5, R >=2 ug/mL (CLSI M100)",
  ceftriaxone: "S <=1, R >=4 ug/mL (CLSI M100)",
  cefepime: "S <=2, R >=16 ug/mL (CLSI M100)",
  "piperacillin-tazobactam": "S <=16, R >=128 ug/mL (CLSI M100)",
  colistin: "I <=2, R >=4 ug/mL (CLSI M100)",
  vancomycin: "S <=2, R >=16 ug/mL (CLSI M100)",
  linezolid: "S <=4, R >=8 ug/mL (CLSI M100)",
  nitrofurantoin: "S <=32, R >=128 ug/mL (CLSI M100)",
  "amoxicillin-clavulanate": "S <=8/4, R >=32/16 ug/mL (CLSI M100)",
  "trimethoprim-sulfamethoxazole": "S <=2/38, R >=4/76 ug/mL (CLSI M100)",
};

export function classifyWhoAwareCategory(antibiotic: string): AwareCategory {
  const d = String(antibiotic || "").toLowerCase();
  if (
    d.includes("colistin") ||
    d.includes("polymyxin") ||
    d.includes("linezolid") ||
    d.includes("daptomycin") ||
    d.includes("avibactam") ||
    d.includes("tigecycline") ||
    d.includes("fosfomycin iv")
  ) {
    return "Reserve";
  }
  if (
    d.includes("amikacin") ||
    d.includes("gentamicin") ||
    d.includes("amoxicillin") ||
    d.includes("ampicillin") ||
    d.includes("nitrofurantoin") ||
    d.includes("doxycycline") ||
    d.includes("trimethoprim") ||
    d.includes("cotrimoxazole") ||
    d.includes("metronidazole") ||
    d.includes("clindamycin")
  ) {
    return "Access";
  }
  return "Watch";
}

export function normalizeSpecimenCategory(raw?: string | null): SpecimenCategory {
  const s = String(raw || "").toLowerCase();
  if (s.includes("urine") || s.includes("uti")) return "Urine";
  if (s.includes("blood") || s.includes("sepsis") || s.includes("bacteremia")) return "Blood";
  if (s.includes("respiratory") || s.includes("sputum") || s.includes("pneumonia") || s.includes("bal")) {
    return "Respiratory";
  }
  if (s.includes("wound") || s.includes("pus") || s.includes("skin")) return "Wound";
  return "All";
}

function parseCaseCultureSensitivities(
  cultureResult?: string | null
): Array<{ antibiotic: string; susceptibility: string }> {
  if (!cultureResult || typeof cultureResult !== "string") return [];
  const idx = cultureResult.toLowerCase().indexOf("sensitivity:");
  const segment = idx >= 0 ? cultureResult.slice(idx + "sensitivity:".length) : cultureResult;
  const parts = segment
    .split(/[;|,]/)
    .map((p) => p.trim())
    .filter(Boolean);

  const parsed: Array<{ antibiotic: string; susceptibility: string }> = [];
  for (const part of parts) {
    const colonIdx = part.indexOf(":");
    if (colonIdx <= 0) continue;
    const drug = part.slice(0, colonIdx).trim();
    const status = part.slice(colonIdx + 1).trim();
    if (!drug || !status) continue;
    parsed.push({ antibiotic: drug, susceptibility: status });
  }
  return parsed;
}

/**
 * Compiles the pathogen-to-antibiotic susceptibility matrix strictly from
 * genuine patient AMR laboratory records and documented positive clinical cultures.
 */
export function compileAntibiogramMatrix(
  amrRecords: Array<Record<string, any>> = [],
  clinicalCases: Array<Record<string, any>> = []
): AntibiogramRow[] {
  const safeAmr = Array.isArray(amrRecords) ? amrRecords : [];
  const safeCases = Array.isArray(clinicalCases) ? clinicalCases : [];

  const map = new Map<
    string,
    {
      pathogen: string;
      antibiotic: string;
      specimen: SpecimenCategory;
      sensitive: number;
      intermediate: number;
      resistant: number;
      total: number;
      breakpoint?: string;
    }
  >();

  const recordOutcome = (
    pathogenRaw: string,
    antibioticRaw: string,
    specimenRaw: string,
    statusRaw: string,
    breakpointRaw?: string
  ) => {
    const pathogen = String(pathogenRaw || "").trim() || "Unspecified Pathogen";
    const antibiotic = String(antibioticRaw || "").trim();
    if (!antibiotic) return;

    const specimen = normalizeSpecimenCategory(specimenRaw);
    const key = `${pathogen.toLowerCase()}::${antibiotic.toLowerCase()}`;

    if (!map.has(key)) {
      map.set(key, {
        pathogen,
        antibiotic,
        specimen,
        sensitive: 0,
        intermediate: 0,
        resistant: 0,
        total: 0,
        breakpoint: breakpointRaw,
      });
    }

    const entry = map.get(key)!;
    if (entry.specimen === "All" && specimen !== "All") {
      entry.specimen = specimen;
    }
    if (!entry.breakpoint && breakpointRaw) {
      entry.breakpoint = breakpointRaw;
    }

    entry.total += 1;
    const status = String(statusRaw || "").toLowerCase();
    if (status.includes("sens") || status.includes("suscept") || status === "s") {
      entry.sensitive += 1;
    } else if (status.includes("inter") || status === "i") {
      entry.intermediate += 1;
    } else {
      entry.resistant += 1;
    }
  };

  const seenPatientOrganisms = new Set<string>();

  for (const rec of safeAmr) {
    const pathogen = rec.organism || "Unspecified Pathogen";
    const specimen = rec.specimenType || "All";
    if (rec.patientId && rec.organism) {
      seenPatientOrganisms.add(`${rec.patientId}::${String(rec.organism).toLowerCase()}`);
    }
    const susceptibilities = Array.isArray(rec.susceptibilities) ? rec.susceptibilities : [];
    for (const item of susceptibilities) {
      recordOutcome(
        pathogen,
        item.antibiotic,
        specimen,
        item.susceptibility,
        item.breakpoints
      );
    }
  }

  // Also include positive culture sensitivity profiles documented on clinical cases
  // if not already duplicated for the same patient + organism in amr_records
  for (const c of safeCases) {
    if (!c.organism || !c.cultureResult) continue;
    const patOrgKey = c.patientId ? `${c.patientId}::${String(c.organism).toLowerCase()}` : "";
    if (patOrgKey && seenPatientOrganisms.has(patOrgKey)) continue;

    const parsedSens = parseCaseCultureSensitivities(c.cultureResult);
    for (const item of parsedSens) {
      recordOutcome(c.organism, item.antibiotic, c.infectionType || "All", item.susceptibility);
    }
  }

  const rows: AntibiogramRow[] = [];
  let idx = 1;
  map.forEach((entry) => {
    const sensPct = entry.total > 0 ? Math.round((entry.sensitive / entry.total) * 100) : 0;
    const interPct = entry.total > 0 ? Math.round((entry.intermediate / entry.total) * 100) : 0;
    const resPct = entry.total > 0 ? Math.max(0, 100 - sensPct - interPct) : 0;
    const aware = classifyWhoAwareCategory(entry.antibiotic);
    const drugKey = entry.antibiotic.toLowerCase();
    const clsiBreakpoint =
      entry.breakpoint && entry.breakpoint !== "CLSI M100"
        ? entry.breakpoint
        : CLSI_BREAKPOINTS_BY_DRUG[drugKey] || "CLSI M100 2024 Audited";

    let clinicalNote = "High in-vitro susceptibility in audited hospital isolates; suitable for targeted therapy.";
    if (resPct >= 50) {
      clinicalNote = `High institutional resistance (${resPct}% R); avoid as empirical monotherapy and consult ID stewardship.`;
    } else if (resPct > 0 || interPct > 0) {
      clinicalNote = `Moderate non-susceptibility (${resPct}% R, ${interPct}% I); verify MIC breakpoint before de-escalation.`;
    } else if (aware === "Reserve") {
      clinicalNote = "WHO Reserve last-resort antimicrobial; requires consultant stewardship sign-off within 48h.";
    }

    rows.push({
      id: `real-${idx++}`,
      pathogen: entry.pathogen,
      antibiotic: entry.antibiotic,
      aware,
      specimen: entry.specimen,
      isolates: entry.total,
      susceptiblePct: sensPct,
      intermediatePct: interPct,
      resistantPct: resPct,
      clsiBreakpoint,
      clinicalNote,
    });
  });

  // Sort by pathogen name, then resistantPct desc so clinicians spot resistance risks first
  return rows.sort((a, b) => {
    const patCmp = a.pathogen.localeCompare(b.pathogen);
    if (patCmp !== 0) return patCmp;
    return b.resistantPct - a.resistantPct;
  });
}

export function computeAntibiogramStats(
  rows: AntibiogramRow[],
  totalRawTests = 0
): AntibiogramSummaryStats {
  const safeRows = Array.isArray(rows) ? rows : [];
  const totalIsolates = safeRows.reduce((acc, r) => acc + r.isolates, 0);
  const avgSusceptibility = safeRows.length
    ? Math.round(safeRows.reduce((acc, r) => acc + r.susceptiblePct, 0) / safeRows.length)
    : 0;
  const avgResistance = safeRows.length
    ? Math.round(safeRows.reduce((acc, r) => acc + r.resistantPct, 0) / safeRows.length)
    : 0;
  const reserveCount = safeRows.filter((r) => r.aware === "Reserve").length;

  const priorityAlerts: PriorityPathogenAlert[] = safeRows
    .filter((r) => r.resistantPct >= 40)
    .sort((a, b) => b.resistantPct - a.resistantPct)
    .slice(0, 3)
    .map((r) => ({
      id: r.id,
      title: `${r.pathogen} — ${r.antibiotic}: ${r.resistantPct}% Resistant`,
      detail: `${r.specimen} isolate panel (${r.clsiBreakpoint}). ${r.clinicalNote}`,
      resistantPct: r.resistantPct,
    }));

  return {
    totalLabTests: Math.max(totalRawTests, safeRows.length > 0 ? 1 : 0),
    totalIsolates,
    avgSusceptibility,
    avgResistance,
    reserveCount,
    priorityAlerts,
  };
}
