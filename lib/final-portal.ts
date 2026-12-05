import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { ApiError } from "./auth";
import { challenges as defaultChallenges } from "./content";
import { safeUrl, submissionLocked } from "./rules";
import { DatasetTeam, findDatasetTeam } from "./dataset";

/** Checks master login credentials (id: guru / pass: ctoguru, or env overrides). */
export function isMasterCredentials(
  identifier: string,
  password: string,
): boolean {
  const cleanId = identifier.trim().toLowerCase();
  const expectedId = (process.env.MASTER_ID || "guru").trim().toLowerCase();
  const expectedPass = process.env.MASTER_PASSWORD || "ctoguru";
  return cleanId === expectedId && password === expectedPass;
}

/** Ensures a persistent ADMIN user record exists in MongoDB for the master login. */
export async function ensureMasterAdminUser() {
  const masterEmail = "guru@master.trivora.local";
  const passwordHash = await hash(process.env.MASTER_PASSWORD || "ctoguru", 10);
  return db.user.upsert({
    where: { email: masterEmail },
    create: {
      name: "Master Guru",
      email: masterEmail,
      phone: "",
      passwordHash,
      role: "ADMIN",
      verified: true,
    },
    update: {
      name: "Master Guru",
      role: "ADMIN",
      verified: true,
    },
  });
}

/** Ensures a default Challenge document exists in MongoDB before linking teams. */
export async function ensureChallengeInDb(challengeId: string | null) {
  if (!challengeId) return null;
  const existing = await db.challenge.findUnique({
    where: { id: challengeId },
  });
  if (existing) return existing;
  const def = defaultChallenges.find((c) => c.id === challengeId);
  if (!def) return null;
  return db.challenge.upsert({
    where: { id: def.id },
    create: { ...def, details: def.details as Prisma.InputJsonValue },
    update: {},
  });
}

const str = z.string().trim().min(1).max(200);

export const teamFullInclude = {
  leader: {
    select: { id: true, name: true, email: true, phone: true },
  },
  members: {
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  },
  challenge: true,
  submission: {
    include: {
      evaluations: {
        select: { total: true, locked: true },
      },
    },
  },
} satisfies Prisma.TeamInclude;

export type TeamWithRelations = Prisma.TeamGetPayload<{
  include: typeof teamFullInclude;
}>;

/** Normalizes numeric phone strings, stripping an optional +91 country prefix. */
export function normalizeDigits(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return digits;
}

/** Generates candidate Team ID formats for tolerant lookup (e.g. TRV001 / TRV-2026-001). */
export function normalizeTeamIdCandidates(query: string): string[] {
  const raw = query.trim();
  const q = raw.toLowerCase();
  const clean = q.replace(/[\s\-_]/g, "");
  const set = new Set<string>([raw, q, q.toUpperCase(), clean, clean.toUpperCase()]);
  const match = clean.match(/^(triv|trv|quan|qtx)?(\d+)$/);
  if (match) {
    const num = parseInt(match[2], 10);
    if (!Number.isNaN(num)) {
      const p3 = String(num).padStart(3, "0");
      const p4 = String(num).padStart(4, "0");
      for (const prefix of ["triv", "trv", "trv-2026-", "trv2026", "quan", "qtx"]) {
        for (const numPart of [p3, p4, String(num)]) {
          const val = prefix + numPart;
          set.add(val);
          set.add(val.toUpperCase());
        }
      }
    }
  }
  return Array.from(set);
}

/** Serializes a Team record for the Final Portal participant or admin UI. */
export function serializeFinalTeam(
  t: TeamWithRelations,
  includeSecrets: boolean,
) {
  const subData = (t.submission?.data as Record<string, unknown>) || {};
  const evals = t.submission?.evaluations || [];
  const avgScore = evals.length
    ? Math.round(
        (evals.reduce((sum, e) => sum + e.total, 0) / evals.length) * 10,
      ) / 10
    : null;

  const sortedMembers = [...t.members].sort((a, b) =>
    a.userId === t.leaderId ? -1 : b.userId === t.leaderId ? 1 : 0,
  );
  const ds = findDatasetTeam(t.id);
  const nonLeadMembers = sortedMembers.filter((m) => m.userId !== t.leaderId);
  const canSeeChallenge = includeSecrets || t.trackRevealed;

  return {
    id: t.id,
    name: t.name,
    ...(includeSecrets ? { passcode: t.passcode || t.leader.phone } : {}),
    challengeId: canSeeChallenge ? t.challengeId : null,
    challenge: canSeeChallenge ? t.challenge : null,
    trackRevealed: t.trackRevealed,
    teamSize: t.teamSize || ds?.teamSize || sortedMembers.length || 4,
    floor: t.floor || ds?.floor || "",
    leaderId: t.leaderId,
    leaderName: t.leader.name || ds?.leaderName || "",
    leaderEmail: t.leader.email,
    leaderPhone: t.leader.phone,
    member1: t.member1 || ds?.member1 || nonLeadMembers[0]?.user.name || "",
    member2: t.member2 || ds?.member2 || nonLeadMembers[1]?.user.name || "",
    member3: t.member3 || ds?.member3 || nonLeadMembers[2]?.user.name || "",
    members: sortedMembers.map((m) => ({
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      phone: m.user.phone,
      isLeader: m.userId === t.leaderId,
    })),
    submission: t.submission
      ? {
          id: t.submission.id,
          name: t.submission.name,
          description: t.submission.description,
          status: t.submission.status,
          published: t.submission.published,
          gitRepoUrl: String(subData.github_repository || ""),
          presentationUrl: String(subData.presentation_pdf || ""),
          demoVideoUrl: String(
            subData.demo_video || subData.live_demo || "",
          ),
          updatedAt: t.submission.updatedAt.toISOString(),
          avgScore,
          evaluationCount: evals.length,
        }
      : null,
    createdAt: t.createdAt.toISOString(),
  };
}

/** Resolves a team by normalized ID, exact team name, or team leader phone number. */
export async function findTeamByQuery(query: string) {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const candidates = normalizeTeamIdCandidates(trimmed);
  const queryDigits = normalizeDigits(trimmed);

  const direct = await db.team.findFirst({
    where: {
      OR: [
        { id: { in: candidates } },
        { name: { equals: trimmed, mode: "insensitive" } },
      ],
    },
    include: teamFullInclude,
  });
  if (direct) return direct;

  if (queryDigits.length >= 7) {
    const all = await db.team.findMany({
      include: teamFullInclude,
      take: 500,
    });
    return (
      all.find((t) => normalizeDigits(t.leader.phone) === queryDigits) || null
    );
  }
  return null;
}

/** Provisions or returns a dataset team in MongoDB on demand. */
export async function ensureDatasetTeamInDb(
  ds: DatasetTeam,
): Promise<TeamWithRelations | null> {
  if (ds.challengeId) await ensureChallengeInDb(ds.challengeId);

  const existing = await db.team.findUnique({
    where: { id: ds.id },
    include: teamFullInclude,
  });
  if (existing) {
    if (
      !existing.trackRevealed ||
      (ds.challengeId && !existing.challengeId) ||
      !existing.passcode ||
      existing.floor !== ds.floor
    ) {
      return db.team.update({
        where: { id: ds.id },
        data: {
          trackRevealed: true,
          passcode: existing.passcode || ds.password,
          teamSize: ds.teamSize,
          floor: ds.floor,
          member1: ds.member1,
          member2: ds.member2,
          member3: ds.member3,
          ...(ds.challengeId && !existing.challengeId
            ? { challengeId: ds.challengeId }
            : {}),
        },
        include: teamFullInclude,
      });
    }
    return existing;
  }

  const slug = ds.id.toLowerCase().replace(/[^a-z0-9]/g, "");
  const leaderEmail = `${slug}@team.trivora.local`;
  const passwordHash = await hash(randomBytes(24).toString("hex"), 8);

  return db.$transaction(async (tx) => {
    const leader = await tx.user.upsert({
      where: { email: leaderEmail },
      create: {
        name: ds.leaderName || ds.name,
        email: leaderEmail,
        phone: "",
        passwordHash,
        registered: true,
      },
      update: { name: ds.leaderName || ds.name },
    });

    await tx.team.upsert({
      where: { id: ds.id },
      create: {
        id: ds.id,
        name: ds.name,
        leaderId: leader.id,
        passcode: ds.password,
        teamSize: ds.teamSize,
        floor: ds.floor,
        member1: ds.member1,
        member2: ds.member2,
        member3: ds.member3,
        challengeId: ds.challengeId,
        trackRevealed: true,
      },
      update: {
        trackRevealed: true,
        ...(ds.challengeId ? { challengeId: ds.challengeId } : {}),
      },
    });

    const rel = await tx.member.findUnique({ where: { userId: leader.id } });
    if (!rel) {
      await tx.member.create({ data: { userId: leader.id, teamId: ds.id } });
    }

    return tx.team.findUnique({
      where: { id: ds.id },
      include: teamFullInclude,
    });
  });
}

/** Validates a team passcode against the team's passcode or leader phone number. */
export function verifyTeamPasscode(team: TeamWithRelations, passcode: string) {
  const input = passcode.trim();
  if (input.length < 4) return false;
  if (team.passcode && input === team.passcode.trim()) return true;

  const inputDigits = normalizeDigits(input);
  const phoneDigits = normalizeDigits(team.leader.phone || "");
  if (inputDigits.length >= 6 && phoneDigits && inputDigits === phoneDigits)
    return true;
  return false;
}

/** Returns the team associated with a signed-in user (member or leader). */
export async function getMemberTeamForUser(userId: string) {
  const membership = await db.member.findUnique({
    where: { userId },
    include: { team: { include: teamFullInclude } },
  });
  if (membership?.team) return membership.team;
  return db.team.findFirst({
    where: { leaderId: userId },
    include: teamFullInclude,
  });
}

/** Saves or locks a final sprint submission inside a row-locked transaction. */
export async function saveFinalSubmission(
  userId: string,
  body: Record<string, unknown>,
  settings: Record<string, unknown>,
) {
  const team = await getMemberTeamForUser(userId);
  if (!team) throw new ApiError(400, "Join or authenticate with a team first.");
  if (submissionLocked(settings))
    throw new ApiError(409, "The submission deadline has passed.");

  const rawGit = typeof body.gitRepoUrl === "string" ? body.gitRepoUrl.trim() : "";
  const rawPpt =
    typeof body.presentationUrl === "string" ? body.presentationUrl.trim() : "";
  const rawDemo =
    typeof body.demoVideoUrl === "string" ? body.demoVideoUrl.trim() : "";

  const gitRepoUrl = safeUrl(rawGit);
  const presentationUrl = safeUrl(rawPpt);
  const demoVideoUrl = safeUrl(rawDemo);

  if (rawGit && !gitRepoUrl)
    throw new ApiError(400, "Enter a valid HTTP/HTTPS GitHub repository URL.");
  if (rawPpt && !presentationUrl)
    throw new ApiError(400, "Enter a valid HTTP/HTTPS presentation link.");
  if (rawDemo && !demoVideoUrl)
    throw new ApiError(400, "Enter a valid HTTP/HTTPS demo video link.");

  const lockFinal = Boolean(body.lockFinal);
  if (lockFinal && !gitRepoUrl)
    throw new ApiError(
      400,
      "A GitHub / Git repository URL is required before locking final submission.",
    );

  const projectName = z
    .string()
    .trim()
    .max(200)
    .parse(body.projectName || "")
    .trim();
  const summary = z
    .string()
    .trim()
    .max(5000)
    .parse(body.summary || "")
    .trim();

  return db.$transaction(async (tx) => {
    const old = await tx.submission.findUnique({ where: { teamId: team.id } });
    if (old && old.status !== "DRAFT")
      throw new ApiError(
        409,
        old.status === "SUBMITTED"
          ? "Final submission is already locked. Contact an organizer if changes are required."
          : "This submission is locked for jury evaluation.",
      );

    const prevData = (old?.data as Record<string, string>) || {};
    const mergedData: Record<string, string> = {
      ...prevData,
      ...(projectName ? { project_name: projectName } : {}),
      ...(summary ? { solution: summary } : {}),
      github_repository: gitRepoUrl,
      presentation_pdf: presentationUrl,
      demo_video: demoVideoUrl,
    };

    const nextName =
      projectName || old?.name || `${team.name} — Final Sprint`;
    const nextDesc = summary || old?.description || "";
    const nextStatus = lockFinal ? "SUBMITTED" : "DRAFT";

    const saved = old
      ? await tx.submission.update({
          where: { id: old.id },
          data: {
            name: nextName,
            description: nextDesc,
            data: mergedData,
            status: nextStatus,
          },
        })
      : await tx.submission.create({
          data: {
            teamId: team.id,
            name: nextName,
            description: nextDesc,
            data: mergedData,
            status: nextStatus,
          },
        });

    await tx.submissionVersion.create({
      data: { submissionId: saved.id, data: mergedData },
    });

    const refreshed = await tx.team.findUnique({
      where: { id: team.id },
      include: teamFullInclude,
    });
    return refreshed ? serializeFinalTeam(refreshed, false) : null;
  });
}

/** Creates or updates a team and its submission links from the Final Admin Console. */
export async function adminSaveFinalTeam(
  actorId: string,
  body: Record<string, unknown>,
) {
  const input = z
    .object({
      id: z.string().trim().min(2).max(60),
      name: str,
      passcode: z.string().trim().max(100).optional(),
      challengeId: z.string().trim().max(100).nullable().optional(),
      trackRevealed: z.boolean().optional(),
      leaderName: str,
      leaderPhone: z.string().trim().max(25).optional().default(""),
      leaderEmail: z.string().trim().email().max(254).optional(),
      floor: z.string().trim().max(50).optional(),
      teamSize: z.number().int().min(1).max(10).optional(),
      member1: z.string().trim().max(200).optional(),
      member2: z.string().trim().max(200).optional(),
      member3: z.string().trim().max(200).optional(),
      status: z
        .enum([
          "DRAFT",
          "SUBMITTED",
          "LOCKED",
          "UNDER REVIEW",
          "FINALIST",
          "WINNER",
        ])
        .optional(),
      gitRepoUrl: z.string().trim().max(500).optional(),
      presentationUrl: z.string().trim().max(500).optional(),
      demoVideoUrl: z.string().trim().max(500).optional(),
      isNew: z.boolean().optional(),
    })
    .parse(body);

  const normalizedId = input.id.toUpperCase();
  const gitUrl = input.gitRepoUrl ? safeUrl(input.gitRepoUrl) : "";
  const pptUrl = input.presentationUrl ? safeUrl(input.presentationUrl) : "";
  const demoUrl = input.demoVideoUrl ? safeUrl(input.demoVideoUrl) : "";
  if (input.gitRepoUrl && !gitUrl)
    throw new ApiError(400, "Invalid GitHub URL.");
  if (input.presentationUrl && !pptUrl)
    throw new ApiError(400, "Invalid presentation URL.");
  if (input.demoVideoUrl && !demoUrl)
    throw new ApiError(400, "Invalid demo video URL.");

  const challengeId = input.challengeId ? input.challengeId : null;
  if (challengeId) {
    const ch = await db.challenge.findUnique({ where: { id: challengeId } });
    if (!ch) throw new ApiError(400, "Selected challenge does not exist.");
  }

  return db.$transaction(async (tx) => {
    const existing = await tx.team.findUnique({
      where: { id: normalizedId },
      include: { leader: true, submission: true },
    });

    if (input.isNew && existing)
      throw new ApiError(409, `Team ID ${normalizedId} already exists.`);

    if (existing) {
      await tx.user.update({
        where: { id: existing.leaderId },
        data: {
          name: input.leaderName,
          phone: input.leaderPhone,
        },
      });
      await tx.team.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          challengeId,
          passcode: input.passcode || existing.passcode || input.leaderPhone,
          ...(typeof input.trackRevealed === "boolean"
            ? { trackRevealed: input.trackRevealed }
            : {}),
          ...(input.floor !== undefined ? { floor: input.floor } : {}),
          ...(input.teamSize !== undefined ? { teamSize: input.teamSize } : {}),
          ...(input.member1 !== undefined ? { member1: input.member1 } : {}),
          ...(input.member2 !== undefined ? { member2: input.member2 } : {}),
          ...(input.member3 !== undefined ? { member3: input.member3 } : {}),
        },
      });
    } else {
      const email =
        input.leaderEmail?.toLowerCase() ||
        `${normalizedId.toLowerCase().replace(/[^a-z0-9]/g, "")}@team.trivora.local`;
      let leader = await tx.user.findUnique({ where: { email } });
      if (!leader) {
        leader = await tx.user.create({
          data: {
            name: input.leaderName,
            email,
            phone: input.leaderPhone,
            passwordHash: await hash(randomBytes(24).toString("hex"), 10),
            registered: true,
          },
        });
      }
      await tx.team.create({
        data: {
          id: normalizedId,
          name: input.name,
          leaderId: leader.id,
          challengeId,
          passcode: input.passcode || input.leaderPhone,
          trackRevealed: Boolean(input.trackRevealed),
          members: {
            create: { userId: leader.id },
          },
        },
      });
    }

    if (gitUrl || pptUrl || demoUrl || input.status || existing?.submission) {
      const prevData =
        (existing?.submission?.data as Record<string, string>) || {};
      const merged = {
        ...prevData,
        ...(input.gitRepoUrl !== undefined
          ? { github_repository: gitUrl }
          : {}),
        ...(input.presentationUrl !== undefined
          ? { presentation_pdf: pptUrl }
          : {}),
        ...(input.demoVideoUrl !== undefined ? { demo_video: demoUrl } : {}),
      };
      const status =
        input.status ||
        existing?.submission?.status ||
        (gitUrl ? "SUBMITTED" : "DRAFT");
      if (existing?.submission) {
        await tx.submission.update({
          where: { id: existing.submission.id },
          data: { data: merged, status },
        });
      } else {
        await tx.submission.create({
          data: {
            teamId: normalizedId,
            name: `${input.name} — Final Sprint`,
            description: "Created via Final Portal Admin Console.",
            data: merged,
            status,
          },
        });
      }
    }

    await tx.auditLog.create({
      data: {
        actorId,
        action: existing ? "final-team:update" : "final-team:create",
        target: normalizedId,
      },
    });

    const teams = await tx.team.findMany({
      include: teamFullInclude,
      orderBy: { id: "asc" },
      take: 500,
    });
    return teams.map((t) => serializeFinalTeam(t, true));
  });
}

/** Deletes a team and its dependent submission/evaluation records inside a transaction. */
export async function adminDeleteFinalTeam(actorId: string, teamId: string) {
  const id = str.parse(teamId);
  return db.$transaction(async (tx) => {
    const existing = await tx.team.findUnique({
      where: { id },
      include: { submission: true },
    });
    if (!existing) throw new ApiError(404, "Team not found.");
    if (existing.submission) {
      await tx.evaluation.deleteMany({
        where: { submissionId: existing.submission.id },
      });
      await tx.assignment.deleteMany({
        where: { submissionId: existing.submission.id },
      });
      await tx.submission.delete({ where: { id: existing.submission.id } });
    }
    await tx.team.delete({ where: { id } });
    await tx.auditLog.create({
      data: { actorId, action: "final-team:delete", target: id },
    });
    const teams = await tx.team.findMany({
      include: teamFullInclude,
      orderBy: { id: "asc" },
      take: 500,
    });
    return teams.map((t) => serializeFinalTeam(t, true));
  });
}

/** Bulk imports teams (10-column roster format) from the Final Admin Console. */
export async function adminBulkImportTeams(
  actorId: string,
  rowsInput: unknown,
) {
  const rowSchema = z.object({
    id: z.string().trim().min(2).max(60),
    name: str,
    leaderName: str,
    leaderPhone: z.string().trim().min(5).max(25),
    passcode: z.string().trim().max(100).optional(),
    challengeId: z.string().trim().max(100).optional(),
    memberNames: z.array(z.string().trim().max(200)).max(4).optional(),
  });
  const rows = z.array(rowSchema).min(1).max(300).parse(rowsInput);
  const validChallengeIds = new Set(
    (await db.challenge.findMany({ select: { id: true } })).map((c) => c.id),
  );
  const defaultHash = await hash(randomBytes(24).toString("hex"), 8);

  await db.$transaction(async (tx) => {
    for (const r of rows) {
      const teamId = r.id.toUpperCase();
      const slug = teamId.toLowerCase().replace(/[^a-z0-9]/g, "");
      const leaderEmail = `${slug}@team.trivora.local`;
      const leader = await tx.user.upsert({
        where: { email: leaderEmail },
        create: {
          name: r.leaderName,
          email: leaderEmail,
          phone: r.leaderPhone,
          passwordHash: defaultHash,
          registered: true,
        },
        update: {
          name: r.leaderName,
          phone: r.leaderPhone,
        },
      });

      const challengeId =
        r.challengeId && validChallengeIds.has(r.challengeId)
          ? r.challengeId
          : null;

      await tx.team.upsert({
        where: { id: teamId },
        create: {
          id: teamId,
          name: r.name,
          leaderId: leader.id,
          challengeId,
          passcode: r.passcode || r.leaderPhone,
        },
        update: {
          name: r.name,
          passcode: r.passcode || r.leaderPhone,
          ...(challengeId ? { challengeId } : {}),
        },
      });

      const existingMember = await tx.member.findUnique({
        where: { userId: leader.id },
      });
      if (!existingMember) {
        await tx.member.create({
          data: { userId: leader.id, teamId },
        });
      }

      const extras = (r.memberNames || [])
        .map((n) => n.trim())
        .filter((n) => n && n.toLowerCase() !== r.leaderName.toLowerCase())
        .slice(0, 3);
      for (let i = 0; i < extras.length; i++) {
        const memEmail = `${slug}.m${i + 1}@team.trivora.local`;
        const memUser = await tx.user.upsert({
          where: { email: memEmail },
          create: {
            name: extras[i],
            email: memEmail,
            phone: r.leaderPhone,
            passwordHash: defaultHash,
            registered: true,
          },
          update: { name: extras[i] },
        });
        const memRel = await tx.member.findUnique({
          where: { userId: memUser.id },
        });
        if (!memRel) {
          await tx.member.create({
            data: { userId: memUser.id, teamId },
          });
        }
      }
    }

    await tx.auditLog.create({
      data: {
        actorId,
        action: "final-team:bulk-import",
        target: `${rows.length} teams`,
      },
    });
  });

  const teams = await db.team.findMany({
    include: teamFullInclude,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return teams.map((t) => serializeFinalTeam(t, true));
}
