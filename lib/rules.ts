import { criteria, eventDefaults } from "./content";
export function eventState(s: Record<string, unknown>, now = Date.now()) {
  const passed = (k: string) =>
    typeof s[k] === "string" &&
    !!s[k] &&
    now >= new Date(s[k] as string).getTime();
  if (passed("completedDate")) return "EVENT COMPLETED";
  if (s.resultsReleased && passed("resultsDate")) return "RESULTS ANNOUNCED";
  if (passed("judgingStart")) return "JUDGING LIVE";
  if (passed("submissionDeadline")) return "SUBMISSION CLOSED";
  if (passed("submissionOpen")) return "SUBMISSION OPEN";
  if (passed("start")) return "HACKATHON LIVE";
  if (passed("registrationClose")) return "REGISTRATION CLOSED";
  if (passed("registrationOpen")) return "REGISTRATIONS OPEN";
  return "COMING SOON";
}
export function scoreTotal(scores: number[]) {
  if (
    scores.length !== criteria.length ||
    scores.some((s, i) => !Number.isInteger(s) || s < 0 || s > criteria[i][1])
  )
    throw Error("Scores must be whole numbers within the published rubric.");
  return scores.reduce((a, b) => a + b, 0);
}
export function submissionLocked(
  settings: Record<string, unknown>,
  now = Date.now(),
) {
  return (
    now >=
    new Date(
      String(settings.submissionDeadline || eventDefaults.submissionDeadline),
    ).getTime()
  );
}
export function safeUrl(value: unknown) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    return ["https:", "http:"].includes(u.protocol) ? u.toString() : "";
  } catch {
    return "";
  }
}
