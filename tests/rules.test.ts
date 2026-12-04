import { test } from "node:test";
import assert from "node:assert/strict";
import {
  eventState,
  scoreTotal,
  submissionLocked,
  safeUrl,
} from "../lib/rules";
import { eventDefaults } from "../lib/content";
test("unannounced registration never opens implicitly", () => {
  assert.equal(
    eventState(eventDefaults, Date.parse("2026-09-12")),
    "COMING SOON",
  );
});
test("event windows have deterministic boundaries", () => {
  const s = {
    ...eventDefaults,
    registrationOpen: "2026-09-01",
    registrationClose: "2026-12-01",
  };
  assert.equal(eventState(s, Date.parse("2026-10-01")), "REGISTRATIONS OPEN");
  assert.equal(eventState(s, Date.parse("2026-12-02")), "REGISTRATION CLOSED");
  assert.equal(
    eventState(s, Date.parse(s.submissionDeadline)),
    "SUBMISSION CLOSED",
  );
});
test("rubric totals exactly 100 and rejects malicious scores", () => {
  assert.equal(scoreTotal([20, 20, 15, 15, 15, 5, 5, 5]), 100);
  assert.throws(() => scoreTotal([21, 20, 15, 15, 15, 5, 5, 5]));
  assert.throws(() => scoreTotal([-1, 0, 0, 0, 0, 0, 0, 0]));
  assert.throws(() => scoreTotal([1.5, 0, 0, 0, 0, 0, 0, 0]));
  assert.throws(() => scoreTotal([100]));
});
test("submission deadline is enforced at the exact boundary", () => {
  const end = Date.parse(eventDefaults.submissionDeadline);
  assert.equal(submissionLocked(eventDefaults, end - 1), false);
  assert.equal(submissionLocked(eventDefaults, end), true);
});
test("user-provided links cannot execute script", () => {
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("data:text/html,bad"), "");
  assert.equal(safeUrl("https://example.com"), "https://example.com/");
});
