import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { ApiError, digest } from "./auth";
import { challenges, eventDefaults } from "./content";
import { normalizeDigits, normalizeTeamIdCandidates } from "./final-portal";
import { safeUrl } from "./rules";

type PreviewMember = {
  id: string;
  name: string;
  email: string;
  phone: string;
  isLeader: boolean;
};

type PreviewSubmission = {
  id: string;
  name: string;
  description: string;
  status: string;
  published: boolean;
  gitRepoUrl: string;
  presentationUrl: string;
  demoVideoUrl: string;
  updatedAt: string;
  avgScore: number | null;
  evaluationCount: number;
};

type PreviewTeam = {
  id: string;
  name: string;
  passcode: string;
  challengeId: string | null;
  challenge: (typeof challenges)[number] | null;
  trackRevealed: boolean;
  leaderId: string;
  leaderName: string;
  leaderEmail: string;
  leaderPhone: string;
  members: PreviewMember[];
  submission: PreviewSubmission | null;
  createdAt: string;
};

type PreviewSession = {
  role: "TEAM" | "ADMIN";
  teamId?: string;
  email: string;
  name: string;
};

type PreviewStore = {
  teams: PreviewTeam[];
  sessions: Map<string, PreviewSession>;
};

const COOKIE_NAME = "trivora_preview_session";
const SAMPLE_ADMIN_EMAIL = "admin@trivora.local";
const SAMPLE_ADMIN_PASSWORD = "Trivora2026!";

export function isFinalPreviewMode() {
  return process.env.NODE_ENV === "development" && !process.env.DATABASE_URL;
}

function createInitialTeams(): PreviewTeam[] {
  const now = new Date().toISOString();
  return [
    {
      id: "TRV-2026-001",
      name: "ASTRANOVA",
      passcode: "9876543210",
      challengeId: challenges[0].id,
      challenge: challenges[0],
      trackRevealed: false,
      leaderId: "preview-lead-1",
      leaderName: "Ananya Rao",
      leaderEmail: "ananya@astranova.dev",
      leaderPhone: "9876543210",
      members: [
        {
          id: "preview-lead-1",
          name: "Ananya Rao",
          email: "ananya@astranova.dev",
          phone: "9876543210",
          isLeader: true,
        },
        {
          id: "preview-m-2",
          name: "Karthik Nair",
          email: "karthik@astranova.dev",
          phone: "9876543211",
          isLeader: false,
        },
        {
          id: "preview-m-3",
          name: "Meera Krishnan",
          email: "meera@astranova.dev",
          phone: "9876543212",
          isLeader: false,
        },
        {
          id: "preview-m-4",
          name: "Rohan Verma",
          email: "rohan@astranova.dev",
          phone: "9876543213",
          isLeader: false,
        },
      ],
      submission: null,
      createdAt: now,
    },
    {
      id: "TRV-2026-002",
      name: "ORBITAL",
      passcode: "9123456780",
      challengeId: challenges[5].id,
      challenge: challenges[5],
      trackRevealed: true,
      leaderId: "preview-lead-2",
      leaderName: "Vikram Menon",
      leaderEmail: "vikram@orbital.dev",
      leaderPhone: "9123456780",
      members: [
        {
          id: "preview-lead-2",
          name: "Vikram Menon",
          email: "vikram@orbital.dev",
          phone: "9123456780",
          isLeader: true,
        },
        {
          id: "preview-m-5",
          name: "Diya Sharma",
          email: "diya@orbital.dev",
          phone: "9123456781",
          isLeader: false,
        },
      ],
      submission: {
        id: "preview-sub-2",
        name: "SwarmOps Mesh",
        description:
          "Multi-agent incident response orchestrator on cloud workers.",
        status: "SUBMITTED",
        published: false,
        gitRepoUrl: "https://github.com/hackhere-sample/swarmops-mesh",
        presentationUrl: "https://docs.google.com/presentation/d/sample-deck",
        demoVideoUrl: "https://example.com/demo",
        updatedAt: now,
        avgScore: 91,
        evaluationCount: 2,
      },
      createdAt: now,
    },
  ];
}

function getStore(): PreviewStore {
  const g = globalThis as unknown as { __trivoraFinalPreview?: PreviewStore };
  if (!g.__trivoraFinalPreview) {
    g.__trivoraFinalPreview = {
      teams: createInitialTeams(),
      sessions: new Map(),
    };
  }
  return g.__trivoraFinalPreview;
}

function stripTeamSecrets(team: PreviewTeam) {
  const { passcode: _passcode, ...rest } = team;
  return rest;
}

async function getSession(): Promise<PreviewSession | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  return getStore().sessions.get(digest(token)) || null;
}

async function setSession(session: PreviewSession) {
  const token = randomBytes(24).toString("hex");
  getStore().sessions.set(digest(token), session);
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 86400,
  });
}

function findPreviewTeam(query: string) {
  const trimmed = query.trim();
  const candidates = normalizeTeamIdCandidates(trimmed);
  const queryDigits = normalizeDigits(trimmed);
  return getStore().teams.find(
    (t) =>
      candidates.includes(t.id.toLowerCase()) ||
      t.name.toLowerCase() === trimmed.toLowerCase() ||
      (queryDigits.length >= 7 &&
        normalizeDigits(t.leaderPhone) === queryDigits),
  );
}

export async function handleFinalPreviewRequest(
  req: NextRequest,
  route: string,
  b: Record<string, unknown>,
) {
  const isGet = req.method === "GET";
  const store = getStore();
  const session = await getSession();

  if (route === "final/state" && isGet) {
    if (!session)
      return NextResponse.json({
        user: null,
        isAdmin: false,
        team: null,
        settings: eventDefaults,
        previewMode: true,
      });
    const team =
      session.role === "TEAM" && session.teamId
        ? store.teams.find((t) => t.id === session.teamId) || null
        : null;
    return NextResponse.json({
      user: {
        id: session.teamId || "preview-admin",
        name: session.name,
        email: session.email,
        role: session.role === "ADMIN" ? "ADMIN" : "PARTICIPANT",
      },
      isAdmin: session.role === "ADMIN",
      team: team ? stripTeamSecrets(team) : null,
      settings: eventDefaults,
      previewMode: true,
    });
  }

  if (route === "auth/logout" && !isGet) {
    const token = (await cookies()).get(COOKIE_NAME)?.value;
    if (token) store.sessions.delete(digest(token));
    (await cookies()).delete(COOKIE_NAME);
    return NextResponse.json({ ok: true });
  }

  if (route === "final/auth/team" && !isGet) {
    const teamId = String(b.teamId || "");
    const passcode = String(b.passcode || "").trim();
    const team = findPreviewTeam(teamId);
    const digitsInput = normalizeDigits(passcode);
    const valid =
      team &&
      passcode.length >= 4 &&
      (passcode.toLowerCase() === team.passcode.toLowerCase() ||
        (digitsInput.length >= 6 &&
          digitsInput === normalizeDigits(team.leaderPhone)));
    if (!team || !valid)
      throw new ApiError(401, "Invalid Team ID or Passcode.");
    await setSession({
      role: "TEAM",
      teamId: team.id,
      email: team.leaderEmail,
      name: team.leaderName,
    });
    return NextResponse.json({
      isAdmin: false,
      team: stripTeamSecrets(team),
      previewMode: true,
    });
  }

  if (route === "final/auth/admin" && !isGet) {
    const email = String(b.email || "")
      .trim()
      .toLowerCase();
    const password = String(b.password || "");
    if (email !== SAMPLE_ADMIN_EMAIL || password !== SAMPLE_ADMIN_PASSWORD)
      throw new ApiError(401, "Invalid administrator credentials.");
    await setSession({
      role: "ADMIN",
      email: SAMPLE_ADMIN_EMAIL,
      name: "TRIVORA Organizer",
    });
    return NextResponse.json({
      isAdmin: true,
      user: {
        id: "preview-admin",
        name: "TRIVORA Organizer",
        email: SAMPLE_ADMIN_EMAIL,
        role: "ADMIN",
      },
      previewMode: true,
    });
  }

  if (!session) throw new ApiError(401, "Please sign in to continue.");

  if (route === "final/reveal" && !isGet) {
    const team = store.teams.find((t) => t.id === session.teamId);
    if (!team) throw new ApiError(400, "Team session not found.");
    if (!team.challenge && typeof b.challengeId === "string") {
      const ch = challenges.find((c) => c.id === b.challengeId) || challenges[0];
      team.challengeId = ch.id;
      team.challenge = ch;
    }
    team.trackRevealed = true;
    return NextResponse.json({ team: stripTeamSecrets(team) });
  }

  if (route === "final/submit" && !isGet) {
    const team = store.teams.find((t) => t.id === session.teamId);
    if (!team) throw new ApiError(400, "Team session not found.");
    if (team.submission && team.submission.status !== "DRAFT")
      throw new ApiError(
        409,
        "Final submission is already locked. Contact an organizer if changes are required.",
      );
    const gitRepoUrl = safeUrl(b.gitRepoUrl);
    const presentationUrl = safeUrl(b.presentationUrl);
    const demoVideoUrl = safeUrl(b.demoVideoUrl);
    if (b.gitRepoUrl && !gitRepoUrl)
      throw new ApiError(400, "Enter a valid HTTP/HTTPS GitHub repository URL.");
    if (b.presentationUrl && !presentationUrl)
      throw new ApiError(400, "Enter a valid HTTP/HTTPS presentation link.");
    if (b.demoVideoUrl && !demoVideoUrl)
      throw new ApiError(400, "Enter a valid HTTP/HTTPS demo video link.");
    const lockFinal = Boolean(b.lockFinal);
    if (lockFinal && !gitRepoUrl)
      throw new ApiError(
        400,
        "A GitHub / Git repository URL is required before locking final submission.",
      );
    team.submission = {
      id: team.submission?.id || `preview-sub-${team.id}`,
      name: String(b.projectName || `${team.name} — Final Sprint`).trim(),
      description: String(
        b.summary || "Final sprint submission recorded via TRIVORA Final Portal.",
      ).trim(),
      status: lockFinal ? "SUBMITTED" : "DRAFT",
      published: false,
      gitRepoUrl,
      presentationUrl,
      demoVideoUrl,
      updatedAt: new Date().toISOString(),
      avgScore: null,
      evaluationCount: 0,
    };
    return NextResponse.json({ team: stripTeamSecrets(team) });
  }

  if (session.role !== "ADMIN")
    throw new ApiError(403, "Administrator access is required.");

  if (route === "final/admin/teams" && isGet)
    return NextResponse.json({ teams: store.teams });

  if (route === "final/admin/reset-reveals" && !isGet) {
    store.teams.forEach((t) => {
      t.trackRevealed = false;
    });
    return NextResponse.json({ teams: store.teams });
  }

  if (route === "final/admin/team/save" && !isGet) {
    const id = String(b.id || "")
      .trim()
      .toUpperCase();
    const challengeId = b.challengeId ? String(b.challengeId) : null;
    const challenge =
      (challengeId && challenges.find((c) => c.id === challengeId)) || null;
    const existing = store.teams.find((t) => t.id === id);
    const gitRepoUrl = b.gitRepoUrl ? safeUrl(b.gitRepoUrl) : "";
    const presentationUrl = b.presentationUrl ? safeUrl(b.presentationUrl) : "";
    const demoVideoUrl = b.demoVideoUrl ? safeUrl(b.demoVideoUrl) : "";

    if (existing) {
      existing.name = String(b.name || existing.name);
      existing.passcode = String(b.passcode || existing.passcode);
      existing.challengeId = challengeId;
      existing.challenge = challenge;
      if (typeof b.trackRevealed === "boolean")
        existing.trackRevealed = b.trackRevealed;
      existing.leaderName = String(b.leaderName || existing.leaderName);
      existing.leaderPhone = String(b.leaderPhone || existing.leaderPhone);
      if (existing.members[0]) {
        existing.members[0].name = existing.leaderName;
        existing.members[0].phone = existing.leaderPhone;
      }
      if (b.status || gitRepoUrl || presentationUrl || demoVideoUrl || existing.submission) {
        existing.submission = {
          id: existing.submission?.id || `preview-sub-${id}`,
          name: existing.submission?.name || `${existing.name} — Final Sprint`,
          description: existing.submission?.description || "",
          status: String(b.status || existing.submission?.status || "DRAFT"),
          published: existing.submission?.published || false,
          gitRepoUrl,
          presentationUrl,
          demoVideoUrl,
          updatedAt: new Date().toISOString(),
          avgScore: existing.submission?.avgScore ?? null,
          evaluationCount: existing.submission?.evaluationCount ?? 0,
        };
      }
    } else {
      const leaderName = String(b.leaderName || "Team Leader");
      const leaderPhone = String(b.leaderPhone || "9876543210");
      store.teams.unshift({
        id,
        name: String(b.name || id),
        passcode: String(b.passcode || leaderPhone),
        challengeId,
        challenge,
        trackRevealed: Boolean(b.trackRevealed),
        leaderId: `preview-lead-${id}`,
        leaderName,
        leaderEmail: `${id.toLowerCase()}@team.trivora.local`,
        leaderPhone,
        members: [
          {
            id: `preview-lead-${id}`,
            name: leaderName,
            email: `${id.toLowerCase()}@team.trivora.local`,
            phone: leaderPhone,
            isLeader: true,
          },
        ],
        submission:
          gitRepoUrl || presentationUrl || demoVideoUrl
            ? {
                id: `preview-sub-${id}`,
                name: `${String(b.name || id)} — Final Sprint`,
                description: "",
                status: String(b.status || "DRAFT"),
                published: false,
                gitRepoUrl,
                presentationUrl,
                demoVideoUrl,
                updatedAt: new Date().toISOString(),
                avgScore: null,
                evaluationCount: 0,
              }
            : null,
        createdAt: new Date().toISOString(),
      });
    }
    return NextResponse.json({ teams: store.teams });
  }

  if (route === "final/admin/team/delete" && !isGet) {
    const teamId = String(b.teamId || "");
    store.teams = store.teams.filter((t) => t.id !== teamId);
    return NextResponse.json({ teams: store.teams });
  }

  if (route === "final/admin/import" && !isGet) {
    const rows = Array.isArray(b.teams) ? b.teams : [];
    for (const raw of rows as Record<string, unknown>[]) {
      const id = String(raw.id || "").toUpperCase();
      if (!id) continue;
      const leaderName = String(raw.leaderName || "Team Leader");
      const leaderPhone = String(raw.leaderPhone || "9876543210");
      const memberNames = Array.isArray(raw.memberNames)
        ? (raw.memberNames as string[])
        : [];
      const members: PreviewMember[] = [
        {
          id: `preview-${id}-0`,
          name: leaderName,
          email: `${id.toLowerCase()}@team.trivora.local`,
          phone: leaderPhone,
          isLeader: true,
        },
        ...memberNames
          .filter((n) => n && n.toLowerCase() !== leaderName.toLowerCase())
          .slice(0, 3)
          .map((n, i) => ({
            id: `preview-${id}-${i + 1}`,
            name: n,
            email: `${id.toLowerCase()}.m${i + 1}@team.trivora.local`,
            phone: leaderPhone,
            isLeader: false,
          })),
      ];
      const existing = store.teams.find((t) => t.id === id);
      if (existing) {
        existing.name = String(raw.name || existing.name);
        existing.leaderName = leaderName;
        existing.leaderPhone = leaderPhone;
        existing.passcode = String(raw.passcode || leaderPhone);
        existing.members = members;
      } else {
        store.teams.push({
          id,
          name: String(raw.name || id),
          passcode: String(raw.passcode || leaderPhone),
          challengeId: null,
          challenge: null,
          trackRevealed: false,
          leaderId: `preview-${id}-0`,
          leaderName,
          leaderEmail: `${id.toLowerCase()}@team.trivora.local`,
          leaderPhone,
          members,
          submission: null,
          createdAt: new Date().toISOString(),
        });
      }
    }
    return NextResponse.json({ teams: store.teams });
  }

  throw new ApiError(404, "Endpoint not found.");
}
