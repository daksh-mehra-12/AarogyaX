import { evaluatePatientAmrHighRisk, PatientAmrRiskEvaluation } from "./patient-pdf";

export interface GlobalPatientSearchItem {
  id: number;
  patientId: string;
  name: string;
  age: number;
  gender: string;
  region?: string;
  bloodGroup?: string;
  amrRisk: PatientAmrRiskEvaluation;
  matchScore: number;
}

/**
 * Filters and ranks patients by name or patientId for the Top Header Bar global search.
 */
export function filterGlobalPatients(
  patients: Array<Record<string, any>> = [],
  rawQuery: string = "",
  maxResults = 8
): GlobalPatientSearchItem[] {
  if (!Array.isArray(patients) || patients.length === 0) {
    return [];
  }

  const query = (rawQuery || "").trim().toLowerCase();

  const mapped = patients
    .map((p) => {
      const id = Number(p?.id || 0);
      const patientId = String(p?.patientId || `PT-${id}`);
      const name = String(p?.name || "Unknown Patient");
      const age = Number(p?.age || 0);
      const gender = String(p?.gender || "Unspecified");
      const region = p?.region ? String(p.region) : undefined;
      const bloodGroup = p?.bloodGroup ? String(p.bloodGroup) : undefined;
      const amrRisk = evaluatePatientAmrHighRisk(p);

      if (!query) {
        return {
          id,
          patientId,
          name,
          age,
          gender,
          region,
          bloodGroup,
          amrRisk,
          matchScore: amrRisk.isHighRisk ? 50 : 10,
        };
      }

      const idLower = patientId.toLowerCase();
      const nameLower = name.toLowerCase();
      const regionLower = (region || "").toLowerCase();

      let matchScore = 0;
      if (idLower === query || nameLower === query) {
        matchScore = 100;
      } else if (idLower.startsWith(query)) {
        matchScore = 90;
      } else if (nameLower.startsWith(query)) {
        matchScore = 85;
      } else if (idLower.includes(query)) {
        matchScore = 75;
      } else if (nameLower.includes(query)) {
        matchScore = 70;
      } else if (regionLower.includes(query)) {
        matchScore = 40;
      }

      return {
        id,
        patientId,
        name,
        age,
        gender,
        region,
        bloodGroup,
        amrRisk,
        matchScore,
      };
    })
    .filter((item) => item.id > 0 && item.matchScore > 0);

  mapped.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return a.name.localeCompare(b.name);
  });

  return mapped.slice(0, maxResults);
}
