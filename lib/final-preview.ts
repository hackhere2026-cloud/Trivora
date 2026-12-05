import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ApiError, isHttpsRequest } from "./auth";
import { challenges, eventDefaults } from "./content";
import { getDbDiagnostic, hasDatabase } from "./db";
import { findDatasetTeam, loadDatasetTeams } from "./dataset";
import { isMasterCredentials } from "./final-portal";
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
  teamSize: number;
  floor: string;
  leaderId: string;
  leaderName: string;
  leaderEmail: string;
  leaderPhone: string;
  member1: string;
  member2: string;
  member3: string;
  members: PreviewMember[];
  submission: PreviewSubmission | null;
  createdAt: string;
};

type PreviewSession = {
  role: "TEAM" | "ADMIN";
  teamId?: string;
  email: string;
  name: string;
  exp: number;
};

type PreviewStore = {
  teams: PreviewTeam[];
  finalSubmitEnabled: boolean;
};

const COOKIE_NAME = "trivora_final_session";

function sessionSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.CRON_SECRET ||
    "trivora-local-dataset-session"
  );
}

export function isDatasetFallbackMode() {
  return !hasDatabase();
}

function createInitialTeams(): PreviewTeam[] {
  const now = new Date().toISOString();
  const dataset = loadDatasetTeams();
  return dataset.map((ds) => {
    const slug = ds.id.toLowerCase();
    const members: PreviewMember[] = [
      {
        id: `${slug}-lead`,
        name: ds.leaderName,
        email: `${slug}@team.trivora.local`,
        phone: "",
        isLeader: true,
      },
      ...[ds.member1, ds.member2, ds.member3]
        .filter(Boolean)
        .map((name, idx) => ({
          id: `${slug}-m${idx + 1}`,
          name,
          email: `${slug}.m${idx + 1}@team.trivora.local`,
          phone: "",
          isLeader: false,
        })),
    ];

    const assignedChallenge = ds.challengeId
      ? challenges.find((c) => c.id === ds.challengeId) || null
      : null;

    return {
      id: ds.id,
      name: ds.name,
      passcode: ds.password,
      challengeId: assignedChallenge?.id || null,
      challenge: assignedChallenge,
      trackRevealed: true,
      teamSize: ds.teamSize,
      floor: ds.floor,
      leaderId: `${slug}-lead`,
      leaderName: ds.leaderName,
      leaderEmail: `${slug}@team.trivora.local`,
      leaderPhone: "",
      member1: ds.member1,
      member2: ds.member2,
      member3: ds.member3,
      members,
      submission: null,
      createdAt: now,
    };
  });
}

function getStore(): PreviewStore {
  const g = globalThis as unknown as { __trivoraFinalDatasetStore?: PreviewStore };
  if (!g.__trivoraFinalDatasetStore) {
    g.__trivoraFinalDatasetStore = {
      teams: createInitialTeams(),
      finalSubmitEnabled: false,
    };
  } else {
    if (typeof g.__trivoraFinalDatasetStore.finalSubmitEnabled !== "boolean") {
      g.__trivoraFinalDatasetStore.finalSubmitEnabled = false;
    }
    for (const team of g.__trivoraFinalDatasetStore.teams) {
      if (!team.challengeId) {
        const ds = findDatasetTeam(team.id);
        const assigned = ds?.challengeId
          ? challenges.find((c) => c.id === ds.challengeId) || null
          : null;
        if (assigned) {
          team.challengeId = assigned.id;
          team.challenge = assigned;
        }
      }
    }
  }
  return g.__trivoraFinalDatasetStore;
}

function stripTeamSecrets(team: PreviewTeam) {
  const { passcode: _passcode, ...rest } = team;
  if (!rest.trackRevealed) {
    return {
      ...rest,
      challengeId: null,
      challenge: null,
    };
  }
  return rest;
}

function signSession(session: PreviewSession): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  const sig = createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySessionCookie(raw: string | undefined): PreviewSession | null {
  if (!raw || !raw.includes(".")) return null;
  const [payload, sig] = raw.split(".", 2);
  const expected = createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
  if (
    Buffer.byteLength(sig) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  )
    return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8"),
    ) as PreviewSession;
    if (!parsed || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function getSession(): Promise<PreviewSession | null> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  return verifySessionCookie(raw);
}

async function setSession(
  session: Omit<PreviewSession, "exp">,
  secureCookie = false,
) {
  const full: PreviewSession = { ...session, exp: Date.now() + 86400000 };
  (await cookies()).set(COOKIE_NAME, signSession(full), {
    httpOnly: true,
    secure: secureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: 86400,
  });
}

function findDatasetStoreTeam(query: string) {
  const clean = query.trim().toUpperCase();
  if (!clean) return undefined;
  return getStore().teams.find((t) => t.id === clean);
}

export async function handleFinalDatasetRequest(
  req: NextRequest,
  route: string,
  b: Record<string, unknown>,
) {
  const isGet = req.method === "GET";
  const store = getStore();
  const session = await getSession();

  if (route === "final/state" && isGet) {
    const dbDiagnostic = getDbDiagnostic();
    const currentSettings = {
      ...eventDefaults,
      finalSubmitEnabled: Boolean(store.finalSubmitEnabled),
    };
    if (!session)
      return NextResponse.json({
        user: null,
        isAdmin: false,
        team: null,
        settings: currentSettings,
        datasetMode: true,
        dbDiagnostic,
      });
    const team =
      session.role === "TEAM" && session.teamId
        ? store.teams.find((t) => t.id === session.teamId) || null
        : null;
    return NextResponse.json({
      user: {
        id: session.teamId || "dataset-admin",
        name: session.name,
        email: session.email,
        role: session.role === "ADMIN" ? "ADMIN" : "PARTICIPANT",
      },
      isAdmin: session.role === "ADMIN",
      team: team ? stripTeamSecrets(team) : null,
      settings: currentSettings,
      datasetMode: true,
      dbDiagnostic,
    });
  }

  if (route === "auth/logout" && !isGet) {
    (await cookies()).delete(COOKIE_NAME);
    return NextResponse.json({ ok: true });
  }

  if (route === "final/auth/team" && !isGet) {
    const teamId = String(b.teamId || "");
    const password = String(b.passcode || "").trim();
    if (isMasterCredentials(teamId, password)) {
      await setSession(
        {
          role: "ADMIN",
          email: "guru@master.trivora.local",
          name: "Master Guru",
        },
        isHttpsRequest(req),
      );
      return NextResponse.json({
        isAdmin: true,
        user: {
          id: "master-guru",
          name: "Master Guru",
          email: "guru@master.trivora.local",
          role: "ADMIN",
        },
        team: null,
        datasetMode: true,
      });
    }
    const team = findDatasetStoreTeam(teamId);
    if (!team || !password || password !== team.passcode)
      throw new ApiError(401, "Invalid Team ID or Password.");
    await setSession(
      {
        role: "TEAM",
        teamId: team.id,
        email: team.leaderEmail,
        name: team.leaderName || team.name,
      },
      isHttpsRequest(req),
    );
    return NextResponse.json({
      isAdmin: false,
      team: stripTeamSecrets(team),
      datasetMode: true,
    });
  }

  if (route === "final/auth/admin" && !isGet) {
    const rawId = String(b.email || "").trim();
    const email = rawId.toLowerCase();
    const password = String(b.password || "");
    const isMaster = isMasterCredentials(rawId, password);
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envPass = process.env.ADMIN_PASSWORD;
    const validEnv = Boolean(
      envEmail && envPass && email === envEmail && password === envPass,
    );
    const validDev =
      process.env.NODE_ENV === "development" &&
      email === "admin@trivora.local" &&
      password === "Trivora2026!";

    if (!isMaster && !validEnv && !validDev)
      throw new ApiError(401, "Invalid administrator credentials.");

    const sessionEmail = isMaster ? "guru@master.trivora.local" : email;
    const sessionName = isMaster ? "Master Guru" : "TRIVORA Organizer";
    await setSession(
      {
        role: "ADMIN",
        email: sessionEmail,
        name: sessionName,
      },
      isHttpsRequest(req),
    );
    return NextResponse.json({
      isAdmin: true,
      user: {
        id: isMaster ? "master-guru" : "dataset-admin",
        name: sessionName,
        email: sessionEmail,
        role: "ADMIN",
      },
      datasetMode: true,
    });
  }

  if (!session) throw new ApiError(401, "Please sign in to continue.");

  if (route === "final/reveal" && !isGet) {
    const team = store.teams.find((t) => t.id === session.teamId);
    if (!team) throw new ApiError(400, "Team session not found.");
    const ds = findDatasetTeam(team.id);
    const datasetChallenge = ds?.challengeId
      ? challenges.find((c) => c.id === ds.challengeId)
      : undefined;
    if (datasetChallenge) {
      team.challengeId = datasetChallenge.id;
      team.challenge = datasetChallenge;
    } else if (!team.challenge) {
      const requested =
        typeof b.challengeId === "string"
          ? challenges.find((c) => c.id === b.challengeId)
          : undefined;
      const fallbackIdx =
        Math.abs(
          team.id
            .split("")
            .reduce((acc, ch) => acc + ch.charCodeAt(0), 0),
        ) % challenges.length;
      const ch = requested || challenges[fallbackIdx];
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
    const cleanLink = (v: unknown) =>
      typeof v === "string" ? v.trim().slice(0, 500) : "";
    const gitRepoUrl = cleanLink(b.gitRepoUrl);
    const presentationUrl = cleanLink(b.presentationUrl);
    const demoVideoUrl = cleanLink(b.demoVideoUrl);
    const lockFinal = Boolean(b.lockFinal);
    if (lockFinal && !store.finalSubmitEnabled)
      throw new ApiError(
        403,
        "Lock & Submit is currently disabled by organizers. You can continue saving drafts.",
      );
    if (lockFinal && !gitRepoUrl)
      throw new ApiError(
        400,
        "Enter a GitHub / Git repository link before locking final submission.",
      );
    team.submission = {
      id: team.submission?.id || `sub-${team.id}`,
      name: String(b.projectName || `${team.name} — Final Sprint`).trim(),
      description: String(b.summary || team.submission?.description || "").trim(),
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
    return NextResponse.json({
      teams: [...store.teams].sort((a, b) => a.id.localeCompare(b.id)),
      finalSubmitEnabled: Boolean(store.finalSubmitEnabled),
    });

  if (route === "final/admin/toggle-submit" && !isGet) {
    store.finalSubmitEnabled = Boolean(b.enabled);
    return NextResponse.json({
      finalSubmitEnabled: store.finalSubmitEnabled,
    });
  }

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
    const cleanLink = (v: unknown) =>
      typeof v === "string" ? v.trim().slice(0, 500) : "";
    const gitRepoUrl = cleanLink(b.gitRepoUrl);
    const presentationUrl = cleanLink(b.presentationUrl);
    const demoVideoUrl = cleanLink(b.demoVideoUrl);

    if (existing) {
      existing.name = String(b.name || existing.name);
      existing.passcode = String(b.passcode || existing.passcode);
      existing.challengeId = challengeId;
      existing.challenge = challenge;
      if (typeof b.trackRevealed === "boolean")
        existing.trackRevealed = b.trackRevealed;
      if (typeof b.floor === "string") existing.floor = b.floor;
      if (typeof b.teamSize === "number") existing.teamSize = b.teamSize;
      existing.leaderName = String(b.leaderName || existing.leaderName);
      if (typeof b.member1 === "string") existing.member1 = b.member1;
      if (typeof b.member2 === "string") existing.member2 = b.member2;
      if (typeof b.member3 === "string") existing.member3 = b.member3;
      existing.leaderPhone = String(b.leaderPhone || existing.leaderPhone);
      if (b.status || gitRepoUrl || presentationUrl || demoVideoUrl || existing.submission) {
        existing.submission = {
          id: existing.submission?.id || `sub-${id}`,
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
      const leaderPhone = String(b.leaderPhone || "");
      store.teams.unshift({
        id,
        name: String(b.name || id),
        passcode: String(b.passcode || leaderPhone),
        challengeId,
        challenge,
        trackRevealed: Boolean(b.trackRevealed),
        teamSize: Number(b.teamSize) || 4,
        floor: String(b.floor || ""),
        leaderId: `${id.toLowerCase()}-lead`,
        leaderName,
        leaderEmail: `${id.toLowerCase()}@team.trivora.local`,
        leaderPhone,
        member1: String(b.member1 || ""),
        member2: String(b.member2 || ""),
        member3: String(b.member3 || ""),
        members: [
          {
            id: `${id.toLowerCase()}-lead`,
            name: leaderName,
            email: `${id.toLowerCase()}@team.trivora.local`,
            phone: leaderPhone,
            isLeader: true,
          },
        ],
        submission:
          gitRepoUrl || presentationUrl || demoVideoUrl
            ? {
                id: `sub-${id}`,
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
      const leaderPhone = String(raw.leaderPhone || "");
      const memberNames = Array.isArray(raw.memberNames)
        ? (raw.memberNames as string[])
        : [];
      const members: PreviewMember[] = [
        {
          id: `${id.toLowerCase()}-lead`,
          name: leaderName,
          email: `${id.toLowerCase()}@team.trivora.local`,
          phone: leaderPhone,
          isLeader: true,
        },
        ...memberNames
          .filter((n) => n && n.toLowerCase() !== leaderName.toLowerCase())
          .slice(0, 3)
          .map((n, i) => ({
            id: `${id.toLowerCase()}-m${i + 1}`,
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
        existing.passcode = String(raw.passcode || existing.passcode);
        existing.member1 = memberNames[0] || existing.member1;
        existing.member2 = memberNames[1] || existing.member2;
        existing.member3 = memberNames[2] || existing.member3;
        existing.members = members;
      } else {
        store.teams.push({
          id,
          name: String(raw.name || id),
          passcode: String(raw.passcode || leaderPhone),
          challengeId: null,
          challenge: null,
          trackRevealed: false,
          teamSize: Number(raw.teamSize) || members.length,
          floor: String(raw.floor || ""),
          leaderId: `${id.toLowerCase()}-lead`,
          leaderName,
          leaderEmail: `${id.toLowerCase()}@team.trivora.local`,
          leaderPhone,
          member1: memberNames[0] || "",
          member2: memberNames[1] || "",
          member3: memberNames[2] || "",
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
