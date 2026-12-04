import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { ApiError } from "./auth";
import { safeUrl, submissionLocked } from "./rules";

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
  const q = query.trim().toLowerCase();
  const clean = q.replace(/[\s\-_]/g, "");
  const set = new Set<string>([q, clean]);
  const match = clean.match(/^(trv|quan|qtx)?(\d+)$/);
  if (match) {
    const num = parseInt(match[2], 10);
    if (!Number.isNaN(num)) {
      const p3 = String(num).padStart(3, "0");
      const p4 = String(num).padStart(4, "0");
      for (const prefix of ["trv", "trv-2026-", "trv2026", "quan", "qtx"]) {
        set.add(prefix + p3);
        set.add(prefix + p4);
        set.add(prefix + String(num));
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

  return {
    id: t.id,
    name: t.name,
    ...(includeSecrets ? { passcode: t.passcode || t.leader.phone } : {}),
    challengeId: t.challengeId,
    challenge: t.challenge,
    trackRevealed: t.trackRevealed,
    leaderId: t.leaderId,
    leaderName: t.leader.name,
    leaderEmail: t.leader.email,
    leaderPhone: t.leader.phone,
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
        { id: { in: candidates, mode: "insensitive" } },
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

/** Validates a team passcode against the team's passcode or leader phone number. */
export function verifyTeamPasscode(team: TeamWithRelations, passcode: string) {
  const input = passcode.trim();
  if (input.length < 4) return false;
  const inputLower = input.toLowerCase();
  const inputDigits = normalizeDigits(input);

  const targets = [team.passcode || "", team.leader.phone || ""]
    .map((v) => v.trim())
    .filter((v) => v.length >= 4);

  for (const target of targets) {
    if (inputLower === target.toLowerCase()) return true;
    const targetDigits = normalizeDigits(target);
    if (inputDigits.length >= 6 && targetDigits && inputDigits === targetDigits)
      return true;
  }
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

  const gitRepoUrl = safeUrl(body.gitRepoUrl);
  const presentationUrl = safeUrl(body.presentationUrl);
  const demoVideoUrl = safeUrl(body.demoVideoUrl);

  if (body.gitRepoUrl && !gitRepoUrl)
    throw new ApiError(400, "Enter a valid HTTP/HTTPS GitHub repository URL.");
  if (body.presentationUrl && !presentationUrl)
    throw new ApiError(400, "Enter a valid HTTP/HTTPS presentation link.");
  if (body.demoVideoUrl && !demoVideoUrl)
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
    await tx.$queryRaw`SELECT id FROM "Team" WHERE id=${team.id} FOR UPDATE`;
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
    const nextDesc =
      summary ||
      old?.description ||
      "Final sprint submission recorded via TRIVORA Final Portal.";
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
      leaderPhone: z.string().trim().min(7).max(25),
      leaderEmail: z.string().trim().email().max(254).optional(),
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
      orderBy: { createdAt: "desc" },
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
      orderBy: { createdAt: "desc" },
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
