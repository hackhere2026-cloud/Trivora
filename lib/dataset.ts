import fs from "node:fs";
import path from "node:path";

export type DatasetTeam = {
  id: string;
  name: string;
  teamSize: number;
  leaderName: string;
  member1: string;
  member2: string;
  member3: string;
  password: string;
  floor: string;
  problemStatement: string;
  challengeId: "echo" | "sentinel" | null;
  sourceFile: string;
};

const DATASET_FILES = [
  "Ground Floor.csv",
  "First Floor.csv",
  "Second Floor.csv",
  "Third Floor.csv",
];

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/** Maps a CSV PROBLEM STATEMENT value to a canonical TRIVORA challenge ID. */
export function resolveDatasetChallengeId(
  problemStatement: string,
): "echo" | "sentinel" | null {
  const upper = problemStatement.trim().toUpperCase();
  if (!upper) return null;
  if (upper.includes("SENTINEL")) return "sentinel";
  if (upper.includes("ECHO")) return "echo";
  return null;
}

let cachedTeams: DatasetTeam[] | null = null;

/** Loads all teams from Dataset/*.csv (uncached in dev so CSV edits take effect immediately). */
export function loadDatasetTeams(): DatasetTeam[] {
  if (cachedTeams && process.env.NODE_ENV === "production") return cachedTeams;

  const dir = path.join(process.cwd(), "Dataset");
  const teams: DatasetTeam[] = [];
  const seen = new Set<string>();

  for (const file of DATASET_FILES) {
    const fullPath = path.join(dir, file);
    if (!fs.existsSync(fullPath)) continue;

    const raw = fs.readFileSync(fullPath, "utf-8");
    const lines = raw.split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const cols = parseCsvLine(line);
      const teamId = (cols[0] || "").trim().toUpperCase();
      if (!teamId || teamId === "TABLE 1" || teamId === "TEAM ID") continue;
      if (seen.has(teamId)) continue;

      const name = (cols[1] || "").trim();
      const parsedSize = parseInt((cols[2] || "").trim(), 10);
      const leaderName = (cols[3] || "").trim();
      const member1 = (cols[4] || "").trim();
      const member2 = (cols[5] || "").trim();
      const member3 = (cols[6] || "").trim();
      const password = (cols[7] || "").trim();
      const floor = (cols[8] || "").trim();
      const problemStatement = (cols[9] || "").trim();
      const challengeId = resolveDatasetChallengeId(problemStatement);

      const nonEmptyMembers = [leaderName, member1, member2, member3].filter(
        Boolean,
      ).length;

      seen.add(teamId);
      teams.push({
        id: teamId,
        name: name || teamId,
        teamSize:
          Number.isFinite(parsedSize) && parsedSize > 0
            ? parsedSize
            : nonEmptyMembers || 1,
        leaderName,
        member1,
        member2,
        member3,
        password,
        floor,
        problemStatement,
        challengeId,
        sourceFile: file,
      });
    }
  }

  cachedTeams = teams;
  return teams;
}

/** Finds a dataset team by exact or normalized TEAM ID (case-insensitive, ignores spaces/hyphens). */
export function findDatasetTeam(teamIdQuery: string): DatasetTeam | undefined {
  const clean = teamIdQuery.trim().toUpperCase();
  if (!clean) return undefined;
  const compact = clean.replace(/[\s\-_]/g, "");
  return loadDatasetTeams().find(
    (t) => t.id === clean || t.id.replace(/[\s\-_]/g, "") === compact,
  );
}

/** Verifies TEAM ID + PASSWORD strictly against the uploaded dataset files. */
export function verifyDatasetCredentials(
  teamIdQuery: string,
  passwordQuery: string,
): DatasetTeam | null {
  const team = findDatasetTeam(teamIdQuery);
  if (!team || !team.password) return null;
  if (passwordQuery.trim() !== team.password) return null;
  return team;
}
