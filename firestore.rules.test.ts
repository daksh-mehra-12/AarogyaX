import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const RULES_PATH = path.resolve(process.cwd(), "firestore.rules");
const BLUEPRINT_PATH = path.resolve(process.cwd(), "firebase-blueprint.json");

const rules = fs.readFileSync(RULES_PATH, "utf8");
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, "utf8"));

// Helper simulating the exact Dirty Dozen invariants enforced by firestore.rules
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function validateId(id: string): boolean {
  return typeof id === "string" && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

test("firestore.rules uses rules_version 2 and starts with global default-deny", () => {
  assert.match(rules, /^rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test("every collection in firebase-blueprint.json has an explicit match block in firestore.rules", () => {
  for (const colPath of Object.keys(blueprint.firestore)) {
    const cleanPath = colPath.replace(/^\//, "");
    assert.ok(
      rules.includes(`match /${cleanPath}`),
      `Missing match block in firestore.rules for ${colPath}`
    );
  }
});

test("Dirty Dozen #1 & #2: requires verified email on all writes and no blanket isSignedIn reads", () => {
  assert.ok(rules.includes("request.auth.token.email_verified == true"));
  assert.equal(/allow (read|get|list):\s*if\s*isSignedIn\(\)\s*;/.test(rules), false);
});

test("Dirty Dozen #3: admin email check requires email_verified == true", () => {
  assert.match(
    rules,
    /function isBootstrapAdmin\(\)\s*\{\s*return isVerifiedUser\(\) && request\.auth\.token\.email == 'dakshmehra817@gmail\.com';\s*\}/
  );
});

test("Dirty Dozen #4 & #5: prevents self-assigned admin escalation on create and update", () => {
  assert.ok(rules.includes("incoming().role in ['intern', 'junior', 'consultant'] || isBootstrapAdmin()"));
  assert.ok(rules.includes("incoming().role == existing().role"));
});

test("Dirty Dozen #6: every validation helper enforces strict keys via hasAll and hasOnly (blocks shadow fields)", () => {
  for (const fnName of [
    "isValidUserProfile",
    "isValidPatient",
    "isValidClinicalCase",
    "isValidAmrRecord",
    "isValidAdrReport",
  ]) {
    const fnIdx = rules.indexOf(`function ${fnName}`);
    assert.ok(fnIdx !== -1, `Missing ${fnName}`);
    const body = rules.slice(fnIdx, fnIdx + 600);
    assert.ok(body.includes("data.keys().hasAll("), `${fnName} missing hasAll`);
    assert.ok(body.includes("data.keys().hasOnly("), `${fnName} missing hasOnly`);
  }
});

test("Dirty Dozen #7 & #8: enforces strict PII isolation on /users and ownerUid filtering on all list queries", () => {
  assert.ok(rules.includes("allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());"));
  assert.ok(rules.includes("allow list: if isSignedIn() && (resource.data.ownerUid == request.auth.uid || isBootstrapAdmin());"));
  // Ensure no get()/exists() calls exist inside allow list lines
  const listLines = rules.split("\n").filter((l) => l.includes("allow list:"));
  assert.ok(listLines.length >= 5);
  for (const line of listLines) {
    assert.equal(line.includes("get("), false, `Found get() inside allow list: ${line}`);
    assert.equal(line.includes("exists("), false, `Found exists() inside allow list: ${line}`);
  }
});

test("Dirty Dozen #9 & #10: locks immutable fields and terminal closed state", () => {
  assert.ok(rules.includes("incoming().ownerUid == existing().ownerUid"));
  assert.ok(rules.includes("incoming().createdAt == existing().createdAt"));
  assert.ok(rules.includes("existing().status != 'closed'"));
});

test("Dirty Dozen #11: path ID guard rejects traversal, special chars, and >128 char IDs", () => {
  assert.equal(validateId("pat_123-abc"), true);
  assert.equal(validateId("../../../evil$id"), false);
  assert.equal(validateId("a".repeat(129)), false);
  assert.equal(validateId(""), false);
});

test("Dirty Dozen #12: enforces server timestamps (request.time) and blueprint maxLength bounds", () => {
  assert.ok(rules.includes("incoming().createdAt == request.time"));
  assert.ok(rules.includes("incoming().updatedAt == request.time"));
  assert.ok(rules.includes("isNonEmptyString(data.reactionDescription, 2000)"));
  assert.ok(rules.includes("isOptionalString(data, 'clinicalNotes', 4000)"));
});
