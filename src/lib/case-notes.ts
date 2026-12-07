export interface CaseQuickNote {
  id: number;
  caseId: number;
  content: string;
  authorId?: number | null;
  authorName?: string;
  authorRole?: string;
  createdAt?: string | null;
}

/**
 * Validates clinician quick note input and returns trimmed text or an error message.
 */
export function validateQuickNoteContent(raw: string): {
  isValid: boolean;
  trimmed: string;
  error?: string;
} {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    return {
      isValid: false,
      trimmed: "",
      error: "Observation note cannot be empty.",
    };
  }
  if (trimmed.length > 1000) {
    return {
      isValid: false,
      trimmed: trimmed.slice(0, 1000),
      error: "Observation note must be 1000 characters or fewer.",
    };
  }
  return {
    isValid: true,
    trimmed,
  };
}

/**
 * Sorts an array of CaseQuickNote items in strict reverse-chronological order (newest first).
 */
export function sortCaseNotesReverseChronological(
  notes: CaseQuickNote[] = []
): CaseQuickNote[] {
  if (!Array.isArray(notes) || notes.length === 0) {
    return [];
  }
  return [...notes].sort((a, b) => {
    const parseTs = (val?: string | null): number => {
      if (!val) return 0;
      const iso = val.includes("T") ? val : val.replace(" ", "T") + (val.includes("Z") ? "" : "Z");
      const ms = Date.parse(iso);
      return Number.isFinite(ms) ? ms : 0;
    };
    const diff = parseTs(b.createdAt) - parseTs(a.createdAt);
    if (diff !== 0) return diff;
    return (b.id || 0) - (a.id || 0);
  });
}

/**
 * Formats a database UTC timestamp string ('YYYY-MM-DD HH:MM:SS' or ISO) for clinical display.
 */
export function formatQuickNoteTimestamp(createdAt?: string | null): string {
  if (!createdAt) return "Just now";
  const raw = String(createdAt).trim();
  const iso = raw.includes("T") ? raw : raw.replace(" ", "T") + (raw.includes("Z") ? "" : "Z");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}
