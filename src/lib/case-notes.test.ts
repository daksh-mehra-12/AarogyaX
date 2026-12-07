import test from "node:test";
import assert from "node:assert/strict";
import {
  validateQuickNoteContent,
  sortCaseNotesReverseChronological,
  formatQuickNoteTimestamp,
} from "./case-notes";

test("validateQuickNoteContent rejects empty strings and trims valid clinical observations", () => {
  const emptyRes = validateQuickNoteContent("   ");
  assert.equal(emptyRes.isValid, false);
  assert.ok(emptyRes.error);

  const validRes = validateQuickNoteContent("  Patient afebrile on Meropenem q8h; WBC trending down.  ");
  assert.equal(validRes.isValid, true);
  assert.equal(validRes.trimmed, "Patient afebrile on Meropenem q8h; WBC trending down.");
});

test("sortCaseNotesReverseChronological orders notes newest-first by timestamp and id", () => {
  const notes = [
    {
      id: 1,
      caseId: 10,
      content: "Initial admission note",
      createdAt: "2026-11-15 08:00:00",
    },
    {
      id: 3,
      caseId: 10,
      content: "De-escalation review completed",
      createdAt: "2026-11-15 14:30:00",
    },
    {
      id: 2,
      caseId: 10,
      content: "Culture sensitivity confirmed ESBL",
      createdAt: "2026-11-15 11:15:00",
    },
  ];

  const sorted = sortCaseNotesReverseChronological(notes);
  assert.deepEqual(
    sorted.map((n) => n.id),
    [3, 2, 1]
  );
  assert.equal(sorted[0].content, "De-escalation review completed");
  assert.equal(sorted[2].content, "Initial admission note");
});

test("formatQuickNoteTimestamp formats valid UTC timestamps cleanly", () => {
  const formatted = formatQuickNoteTimestamp("2026-11-15 14:30:00");
  assert.ok(formatted.includes("2026"));
  assert.equal(formatQuickNoteTimestamp(null), "Just now");
});
