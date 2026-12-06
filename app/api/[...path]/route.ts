import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { randomBytes } from "node:crypto";
import { hash, compare } from "bcryptjs";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db, hasDatabase, withDbRetry } from "@/lib/db";
import {
  ApiError,
  currentUser,
  createSession,
  digest,
  isHttpsRequest,
  rateLimit,
  publicUser,
  sendToken,
} from "@/lib/auth";
import { eventDefaults } from "@/lib/content";
import { uploadForm } from "@/lib/storage";
import { submissionLocked, scoreTotal } from "@/lib/rules";
import {
  teamFullInclude,
  serializeFinalTeam,
  findTeamsByQuery,
  verifyTeamPasscode,
  ensureChallengeInDb,
  ensureDatasetTeamInDb,
  ensureMasterAdminUser,
  getMemberTeamForUser,
  isMasterCredentials,
  saveFinalSubmission,
  adminSaveFinalTeam,
  adminDeleteFinalTeam,
  adminBulkImportTeams,
} from "@/lib/final-portal";
import { findDatasetTeam, verifyDatasetCredentials } from "@/lib/dataset";
import {
  isDatasetFallbackMode,
  handleFinalDatasetRequest,
} from "@/lib/final-preview";
export const runtime = "nodejs";
const str = z.string().trim().min(1).max(200);
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((s) => s.toLowerCase());
const json = z.record(z.unknown());
const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  profile: true,
  registered: true,
  verified: true,
  createdAt: true,
};
const teamInclude = {
  members: {
    include: { user: { select: { id: true, name: true, email: true } } },
  },
  challenge: true,
  submission: true,
};
async function settings() {
  return {
    ...eventDefaults,
    ...(((
      await withDbRetry(() => db.settings.findUnique({ where: { id: "event" } }))
    )?.data as object) || {}),
  };
}
function normalizeOrigin(value?: string | null): string {
  if (!value) return "";
  try {
    return new URL(value.trim()).origin.toLowerCase();
  } catch {
    return value.trim().replace(/\/+$/, "").toLowerCase();
  }
}

function isAllowedOrigin(req: NextRequest, originHeader: string | null): boolean {
  const effectiveOrigin = originHeader || req.headers.get("referer");
  if (!effectiveOrigin) {
    return req.headers.get("sec-fetch-site") === "same-origin";
  }
  const normalized = normalizeOrigin(effectiveOrigin);
  if (!normalized) return false;

  const allowed = new Set(
    [
      process.env.APP_URL,
      process.env.NEXT_PUBLIC_APP_URL,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
      process.env.VERCEL_BRANCH_URL
        ? `https://${process.env.VERCEL_BRANCH_URL}`
        : "",
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "",
      req.nextUrl.origin,
    ]
      .map((item) => normalizeOrigin(item))
      .filter(Boolean),
  );
  if (allowed.has(normalized)) return true;

  try {
    const originHost = new URL(normalized).host.toLowerCase();
    const requestHosts = [
      req.headers.get("x-forwarded-host"),
      req.headers.get("host"),
      req.nextUrl.host,
    ]
      .flatMap((h) => (h ? h.split(",") : []))
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean);
    if (requestHosts.includes(originHost)) return true;
  } catch {
    return false;
  }
  return false;
}

async function handle(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const p = (await context.params).path;
    const route = p.join("/");
    const isGet = req.method === "GET";
    if (!isGet) {
      const origin = req.headers.get("origin");
      if (!isAllowedOrigin(req, origin))
        throw new ApiError(403, "Invalid request origin.");
      if (!req.headers.get("content-type")?.includes("application/json"))
        throw new ApiError(415, "JSON is required.");
    }
    const raw = isGet ? "" : await req.text();
    if (raw.length > 100000) throw new ApiError(413, "Request is too large.");
    const b = isGet ? {} : JSON.parse(raw || "{}");
    if (isDatasetFallbackMode() && (p[0] === "final" || route === "auth/logout"))
      return await handleFinalDatasetRequest(req, route, b);
    if (!hasDatabase())
      throw new ApiError(
        503,
        "Registration services are being prepared. Please check back soon.",
      );
    const u = await currentUser();
    if (route === "auth/me")
      return NextResponse.json({ user: u ? publicUser(u) : null });
    if (route === "auth/register" && !isGet) {
      await rateLimit("register:" + digest(email.parse(b.email)), 5);
      const s = await settings();
      if (
        !s.registrationOpen ||
        Date.now() < new Date(s.registrationOpen).getTime() ||
        (s.registrationClose &&
          Date.now() > new Date(s.registrationClose).getTime())
      )
        throw new ApiError(
          409,
          "Registration dates will be announced soon, or registration has closed.",
        );
      const input = z
        .object({
          name: str,
          email,
          phone: z.string().min(7).max(25),
          password: z.string().min(12).max(72),
        })
        .parse(b);
      const user = await db.user.create({
        data: {
          name: input.name,
          email: input.email,
          phone: input.phone,
          passwordHash: await hash(input.password, 12),
        },
      });
      await createSession(user.id, isHttpsRequest(req));
      let emailSent = false;
      try {
        emailSent = await sendToken(user.id, user.email, "VERIFY");
      } catch {}
      return NextResponse.json({ user: publicUser(user), emailSent });
    }
    if (route === "auth/login" && !isGet) {
      const e = email.parse(b.email);
      await rateLimit("login:" + digest(e));
      const user = await db.user.findUnique({ where: { email: e } });
      const valid = await compare(
        z.string().max(72).parse(b.password),
        user?.passwordHash ||
          "$2b$12$GqHzZkHRXVFHVoFt7OTqHe2KiORlTnPsrSHFbRdMCYDOO14H5uSJm",
      );
      if (!user || !valid)
        throw new ApiError(401, "Email or password is incorrect.");
      await createSession(user.id, isHttpsRequest(req));
      return NextResponse.json({ user: publicUser(user) });
    }
    if (route === "auth/forgot" && !isGet) {
      const e = email.parse(b.email);
      await rateLimit("forgot:" + digest(e), 4);
      if (!process.env.RESEND_API_KEY)
        throw new ApiError(
          503,
          "Password recovery email is not configured. Contact the event organizer.",
        );
      const user = await db.user.findUnique({ where: { email: e } });
      if (user) await sendToken(user.id, e, "RESET");
      return NextResponse.json({
        message: "If an account exists, a recovery email is on its way.",
      });
    }
    if (["auth/reset", "auth/verify"].includes(route) && !isGet) {
      const type = route === "auth/reset" ? "RESET" : "VERIFY";
      const id = digest(str.parse(b.token));
      await db.$transaction(async (tx) => {
        const token = await tx.token.findUnique({ where: { id } });
        if (!token || token.type !== type || token.expiresAt < new Date())
          throw new ApiError(400, "This link has expired or is invalid.");
        const removed = await tx.token.deleteMany({ where: { id } });
        if (removed.count !== 1) throw new ApiError(409, "Link already used.");
        await tx.user.update({
          where: { id: token.userId },
          data:
            type === "RESET"
              ? {
                  passwordHash: await hash(
                    z.string().min(12).max(72).parse(b.password),
                    12,
                  ),
                }
              : { verified: true },
        });
        if (type === "RESET")
          await tx.session.deleteMany({ where: { userId: token.userId } });
      });
      return NextResponse.json({
        message:
          type === "RESET"
            ? "Password reset. You can now sign in."
            : "Email verified.",
      });
    }
    if (p[0] === "verify" && isGet) {
      const cert = await db.certificate.findUnique({
        where: { id: p[1] },
        include: { user: { select: { name: true } } },
      });
      if (!cert) throw new ApiError(404, "Certificate not found.");
      return NextResponse.json(cert);
    }
    if (p[0] === "showcase" && isGet) {
      const page = Math.max(
        1,
        Number(req.nextUrl.searchParams.get("page")) || 1,
      );
      const q = (req.nextUrl.searchParams.get("q") || "").slice(0, 100);
      const challenge = req.nextUrl.searchParams.get("challenge");
      const status = req.nextUrl.searchParams.get("status");
      const tech = (req.nextUrl.searchParams.get("tech") || "").slice(0, 100);
      const where: Prisma.SubmissionWhereInput = {
        published: true,
        status: { not: "DRAFT" },
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(challenge ? { team: { challengeId: challenge } } : {}),
        ...(["FINALIST", "WINNER"].includes(status || "")
          ? { status: status! }
          : {}),
      };
      if (p[1]) {
        const row = await db.submission.findFirst({
          where: { id: p[1], published: true, status: { not: "DRAFT" } },
          include: { team: { select: { name: true, challenge: true } } },
        });
        if (!row) throw new ApiError(404, "Project not found.");
        return NextResponse.json(row);
      }
      if (tech) {
        const techLower = tech.toLowerCase();
        const matching = (
          await db.submission.findMany({
            where,
            include: { team: { select: { name: true, challenge: true } } },
            orderBy: { createdAt: "desc" },
          })
        ).filter((item) => {
          const d = (item.data as Record<string, unknown>) || {};
          return ["tech_stack", "ai_technologies", "cloud_technologies"].some(
            (key) => String(d[key] || "").toLowerCase().includes(techLower),
          );
        });
        return NextResponse.json({
          rows: matching.slice((page - 1) * 12, page * 12),
          total: matching.length,
        });
      }
      return NextResponse.json({
        rows: await db.submission.findMany({
          where,
          include: { team: { select: { name: true, challenge: true } } },
          take: 12,
          skip: (page - 1) * 12,
          orderBy: { createdAt: "desc" },
        }),
        total: await db.submission.count({ where }),
      });
    }
    if (route === "leaderboard" && isGet) {
      const s = await settings();
      if (!s.leaderboardEnabled || !s.resultsReleased)
        throw new ApiError(404, "Results have not been released.");
      const ranked = await db.evaluation.groupBy({
        by: ["submissionId"],
        where: {
          locked: true,
          submission: { published: true, status: { not: "DRAFT" } },
        },
        _avg: { total: true },
        orderBy: { _avg: { total: "desc" } },
        take: 100,
      });
      const projects = await db.submission.findMany({
        where: { id: { in: ranked.map((x) => x.submissionId) } },
        select: {
          id: true,
          name: true,
          status: true,
          team: {
            select: { name: true, challenge: { select: { name: true } } },
          },
        },
      });
      return NextResponse.json(
        ranked.map((x, i) => ({
          ...projects.find((p) => p.id === x.submissionId),
          rank: i + 1,
          score: x._avg.total,
        })),
      );
    }
    if (route === "final/state" && isGet) {
      const s = await settings();
      if (!u)
        return NextResponse.json({
          user: null,
          isAdmin: false,
          team: null,
          settings: s,
          connected: true,
        });
      const isAdmin = ["ADMIN", "ORGANIZER"].includes(u.role);
      const team = isAdmin ? null : await getMemberTeamForUser(u.id);
      return NextResponse.json({
        user: publicUser(u),
        isAdmin,
        team: team ? serializeFinalTeam(team, false) : null,
        settings: s,
        connected: true,
      });
    }
    if (route === "final/auth/team" && !isGet) {
      const input = z
        .object({
          teamId: str,
          passcode: z.string().trim().min(4).max(100),
        })
        .parse(b);
      await rateLimit("final-team:" + digest(input.teamId.toLowerCase()), 40);
      if (isMasterCredentials(input.teamId, input.passcode)) {
        const masterUser = await ensureMasterAdminUser();
        await createSession(masterUser.id, isHttpsRequest(req));
        return NextResponse.json({
          user: publicUser(masterUser),
          isAdmin: true,
          team: null,
        });
      }
      const datasetTeam = verifyDatasetCredentials(input.teamId, input.passcode);
      const candidates = await findTeamsByQuery(input.teamId);
      let team: (typeof candidates)[number] | null =
        candidates.find((t) => verifyTeamPasscode(t, input.passcode)) ||
        candidates[0] ||
        null;
      if (datasetTeam) {
        const needsSync =
          !team ||
          team.id !== datasetTeam.id ||
          !team.trackRevealed ||
          !team.passcode ||
          team.floor !== datasetTeam.floor ||
          Boolean(datasetTeam.challengeId && !team.challengeId);
        if (needsSync) {
          team = await ensureDatasetTeamInDb(datasetTeam);
        }
      }
      if (
        !team ||
        (!datasetTeam && !verifyTeamPasscode(team, input.passcode))
      )
        throw new ApiError(401, "Invalid Team ID or Password.");
      await createSession(team.leaderId, isHttpsRequest(req));
      return NextResponse.json({
        isAdmin: false,
        team: serializeFinalTeam(team, false),
      });
    }
    if (route === "final/auth/admin" && !isGet) {
      const rawId = str.parse(b.email);
      const passwordInput = z.string().max(72).parse(b.password);
      await rateLimit("final-admin:" + digest(rawId.toLowerCase()), 20);
      if (isMasterCredentials(rawId, passwordInput)) {
        const masterUser = await ensureMasterAdminUser();
        await createSession(masterUser.id, isHttpsRequest(req));
        return NextResponse.json({
          user: publicUser(masterUser),
          isAdmin: true,
        });
      }
      const e = email.parse(rawId);
      let user = await db.user.findUnique({ where: { email: e } });
      const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      const envAdminPass = process.env.ADMIN_PASSWORD;
      if (
        !user &&
        envAdminEmail &&
        envAdminPass &&
        e === envAdminEmail &&
        passwordInput === envAdminPass
      ) {
        user = await db.user.create({
          data: {
            name: "Organizer",
            email: envAdminEmail,
            phone: "",
            passwordHash: await hash(envAdminPass, 12),
            role: "ADMIN",
            verified: true,
          },
        });
      }
      const valid = await compare(
        passwordInput,
        user?.passwordHash ||
          "$2b$12$GqHzZkHRXVFHVoFt7OTqHe2KiORlTnPsrSHFbRdMCYDOO14H5uSJm",
      );
      if (!user || !valid || !["ADMIN", "ORGANIZER"].includes(user.role))
        throw new ApiError(401, "Invalid administrator credentials.");
      await createSession(user.id, isHttpsRequest(req));
      return NextResponse.json({
        user: publicUser(user),
        isAdmin: true,
      });
    }
    if (!u) throw new ApiError(401, "Please sign in to continue.");
    if (!isGet) await rateLimit("user:" + u.id, 120);
    if (route === "auth/logout" && !isGet) {
      const token = (await cookies()).get("trivora_session")?.value;
      if (token) await db.session.deleteMany({ where: { id: digest(token) } });
      (await cookies()).delete("trivora_session");
      return NextResponse.json({ ok: true });
    }
    if (route === "auth/revoke-all" && !isGet) {
      await db.session.deleteMany({ where: { userId: u.id } });
      (await cookies()).delete("trivora_session");
      return NextResponse.json({ ok: true });
    }
    if (route === "auth/resend" && !isGet) {
      if (!(await sendToken(u.id, u.email, "VERIFY")))
        throw new ApiError(503, "Email verification is not configured yet.");
      return NextResponse.json({ message: "Verification email sent." });
    }
    if (route === "uploads/sign" && !isGet)
      return NextResponse.json(
        await uploadForm(
          u.id,
          str.parse(b.type),
          z.number().int().positive().parse(b.size),
        ),
      );
    if (route === "profile" && !isGet) {
      const profile = z.record(z.string().max(2000)).parse(b.profile);
      await db.user.update({
        where: { id: u.id },
        data: { profile, ...(b.name ? { name: str.parse(b.name) } : {}) },
      });
      return NextResponse.json({ ok: true });
    }
    if (route === "dashboard" && isGet) {
      const membership = await db.member.findUnique({
        where: { userId: u.id },
        include: { team: { include: teamInclude } },
      });
      const s = await settings();
      const announcements = await db.content.findMany({
        where: { kind: "announcements", enabled: true },
        take: 100,
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({
        user: publicUser(u),
        team: membership?.team || null,
        settings: s,
        invitations: await db.invitation.findMany({
          where: { email: u.email, status: "PENDING" },
          include: { team: { select: { name: true } } },
        }),
        announcements: announcements.filter((a) => {
          const d = a.data as Record<string, string>;
          return (
            ["ALL", u.role].includes(d.audience || "ALL") &&
            (!d.expiry || new Date(d.expiry) > new Date()) &&
            (!d.publishedDate || new Date(d.publishedDate) <= new Date())
          );
        }),
        bookings: await db.booking.findMany({
          where: { userId: u.id },
          include: { slot: { include: { mentor: true } } },
          take: 50,
        }),
        certificates: await db.certificate.findMany({
          where: { userId: u.id },
          take: 50,
        }),
      });
    }
    if (route === "registration/confirm" && !isGet) {
      const m = await db.member.findUnique({
        where: { userId: u.id },
        include: { team: true },
      });
      if (!m?.team.challengeId)
        throw new ApiError(400, "Join a team and select a challenge first.");
      const profile = u.profile as Record<string, string>;
      if (
        !profile.college_organization ||
        !profile.city ||
        !profile.country ||
        !profile.technical_skills
      )
        throw new ApiError(
          400,
          "Complete your organization, city, country, and technical skills.",
        );
      await db.$transaction(async (tx) => {
        const updated = await tx.user.updateMany({
          where: { id: u.id, registered: false },
          data: { registered: true },
        });
        if (updated.count && process.env.RESEND_API_KEY)
          await tx.emailJob.create({
            data: {
              to: u.email,
              subject: "You’re registered for TRIVORA 2026",
              text: `Registration successful.\nTeam: ${m.team.name} (${m.team.id})\nChallenge: ${m.team.challengeId}\nYour workspace: ${process.env.APP_URL}/dashboard`,
            },
          });
      });
      return NextResponse.json({ ok: true });
    }
    if (route === "team/create" && !isGet) {
      await db.$transaction(async (tx) => {
        if (await tx.member.findUnique({ where: { userId: u.id } }))
          throw new ApiError(409, "You already belong to a team.");
        await tx.team.create({
          data: {
            id: "TRV-2026-" + randomBytes(4).toString("hex").toUpperCase(),
            name: str.parse(b.name),
            leaderId: u.id,
            members: { create: { userId: u.id } },
          },
        });
      });
      return NextResponse.json({ ok: true });
    }
    if (route === "team/respond" && !isGet) {
      await db.$transaction(async (tx) => {
        const inv = await tx.invitation.findUnique({
          where: { id: str.parse(b.id) },
        });
        if (!inv || inv.email !== u.email || inv.status !== "PENDING")
          throw new ApiError(403, "Invitation is unavailable.");
        if (b.accept) {
          if ((await tx.member.count({ where: { teamId: inv.teamId } })) >= 4)
            throw new ApiError(409, "This team already has four members.");
          if (await tx.member.findUnique({ where: { userId: u.id } }))
            throw new ApiError(409, "Leave your current team first.");
          await tx.member.create({
            data: { userId: u.id, teamId: inv.teamId },
          });
        }
        await tx.invitation.update({
          where: { id: inv.id },
          data: { status: b.accept ? "ACCEPTED" : "REJECTED", userId: u.id },
        });
      });
      return NextResponse.json({ ok: true });
    }
    if (p[0] === "team" && !isGet) {
      await db.$transaction(async (tx) => {
        const member = await tx.member.findUnique({
          where: { userId: u.id },
          include: { team: true },
        });
        if (!member) throw new ApiError(400, "Create or join a team first.");
        const t = member.team;
        if (p[1] === "leave") {
          if (t.leaderId === u.id)
            throw new ApiError(
              409,
              "Team leaders must remain with their team.",
            );
          await tx.member.delete({ where: { userId: u.id } });
          await tx.user.update({
            where: { id: u.id },
            data: { registered: false },
          });
          return;
        }
        if (t.leaderId !== u.id)
          throw new ApiError(
            403,
            "Only the team leader can perform this action.",
          );
        if (p[1] === "invite") {
          if ((await tx.member.count({ where: { teamId: t.id } })) >= 4)
            throw new ApiError(409, "Team capacity is four members.");
          const e = email.parse(b.email);
          await tx.invitation.upsert({
            where: { teamId_email: { teamId: t.id, email: e } },
            create: { teamId: t.id, email: e },
            update: { status: "PENDING" },
          });
        } else if (p[1] === "rename")
          await tx.team.update({
            where: { id: t.id },
            data: { name: str.parse(b.name) },
          });
        else if (p[1] === "remove") {
          if (b.userId === u.id)
            throw new ApiError(400, "You cannot remove the team leader.");
          await tx.member.deleteMany({
            where: { teamId: t.id, userId: str.parse(b.userId) },
          });
          await tx.user.update({
            where: { id: b.userId },
            data: { registered: false },
          });
        } else if (p[1] === "challenge") {
          if (submissionLocked(await settings()))
            throw new ApiError(409, "Challenge selection has closed.");
          const challenge = await tx.challenge.findFirst({
            where: { id: str.parse(b.challengeId), enabled: true },
          });
          if (!challenge) throw new ApiError(404, "Challenge unavailable.");
          await tx.team.update({
            where: { id: t.id },
            data: { challengeId: challenge.id },
          });
        } else throw new ApiError(404, "Action not found.");
      });
      return NextResponse.json({ ok: true });
    }
    if (route === "submission" && !isGet) {
      const m = await db.member.findUnique({
        where: { userId: u.id },
        include: { team: true },
      });
      if (!m || m.team.leaderId !== u.id)
        throw new ApiError(403, "Only team leaders can save submissions.");
      if (!m.team.challengeId)
        throw new ApiError(400, "Select a challenge first.");
      if (submissionLocked(await settings()))
        throw new ApiError(409, "The submission deadline has passed.");
      const data = z.record(z.string().max(15000)).parse(b.data);
      for (const key of [
        "github_repository",
        "live_demo",
        "demo_video",
        "presentation_pdf",
        "project_thumbnail",
        "documentation",
      ])
        if (data[key])
          z.string()
            .url()
            .refine((v) => v.startsWith("https://"), "Use HTTPS links")
            .parse(data[key]);
      if (b.submit)
        for (const key of [
          "project_name",
          "problem_statement",
          "solution",
          "detailed_description",
          "tech_stack",
          "ai_technologies",
          "cloud_technologies",
          "github_repository",
        ])
          if (!data[key]?.trim())
            throw new ApiError(
              400,
              "Complete all required project fields before submitting.",
            );
      await db.$transaction(async (tx) => {
        const old = await tx.submission.findUnique({
          where: { teamId: m.teamId },
        });
        if (old && !["DRAFT", "SUBMITTED"].includes(old.status))
          throw new ApiError(409, "This submission is locked for review.");
        const values = {
          name: data.project_name || "Untitled project",
          description: data.solution || "",
          data,
          status: b.submit ? "SUBMITTED" : "DRAFT",
        };
        let saved: { id: string };
        if (old) {
          const updated = await tx.submission.updateMany({
            where: { id: old.id, status: { in: ["DRAFT", "SUBMITTED"] } },
            data: values,
          });
          if (!updated.count)
            throw new ApiError(
              409,
              "This submission was locked while you were editing.",
            );
          saved = old;
        } else
          saved = await tx.submission.create({
            data: { teamId: m.teamId, ...values },
          });
        await tx.submissionVersion.create({
          data: { submissionId: saved.id, data },
        });
      });
      return NextResponse.json({ ok: true });
    }
    if (route === "mentors/slots" && isGet)
      return NextResponse.json(
        await db.mentorSlot.findMany({
          where: { start: { gt: new Date() } },
          include: { mentor: true, booking: { select: { id: true } } },
          orderBy: { start: "asc" },
          take: 100,
        }),
      );
    if (route === "mentors/book" && !isGet) {
      const slot = await db.mentorSlot.findUnique({
        where: { id: str.parse(b.slotId) },
      });
      if (!slot || slot.start < new Date())
        throw new ApiError(409, "This session is no longer available.");
      await db.booking.create({ data: { slotId: slot.id, userId: u.id } });
      return NextResponse.json({ ok: true });
    }
    if (route === "mentors/cancel" && !isGet) {
      await db.booking.deleteMany({
        where: { id: str.parse(b.id), userId: u.id },
      });
      return NextResponse.json({ ok: true });
    }
    if (p[0] === "judge") {
      if (!["JUDGE", "ADMIN"].includes(u.role))
        throw new ApiError(403, "Judge access is required.");
      if (isGet)
        return NextResponse.json(
          await db.assignment.findMany({
            where: { judgeId: u.id },
            include: {
              submission: {
                include: {
                  team: { select: { name: true, challenge: true } },
                  evaluations: { where: { judgeId: u.id } },
                },
              },
            },
            take: 50,
          }),
        );
      if (p[1] === "evaluate") {
        const id = str.parse(b.submissionId);
        if (
          !(await db.assignment.findUnique({
            where: {
              judgeId_submissionId: { judgeId: u.id, submissionId: id },
            },
          }))
        )
          throw new ApiError(403, "This project is not assigned to you.");
        const scores = z.array(z.number()).parse(b.scores);
        let total: number;
        try {
          total = scoreTotal(scores);
        } catch (error) {
          throw new ApiError(400, (error as Error).message);
        }
        await db.$transaction(async (tx) => {
          const old = await tx.evaluation.findUnique({
            where: {
              judgeId_submissionId: { judgeId: u.id, submissionId: id },
            },
          });
          if (old?.locked)
            throw new ApiError(
              409,
              "This evaluation has been submitted and locked.",
            );
          const data = {
            scores,
            comments: z
              .string()
              .max(10000)
              .parse(b.comments || ""),
            total,
            locked: !!b.submit,
          };
          await tx.evaluation.upsert({
            where: {
              judgeId_submissionId: { judgeId: u.id, submissionId: id },
            },
            create: { judgeId: u.id, submissionId: id, ...data },
            update: data,
          });
        });
        return NextResponse.json({ ok: true });
      }
    }
    if (route === "final/reveal" && !isGet) {
      const team = await getMemberTeamForUser(u.id);
      if (!team)
        throw new ApiError(400, "Join or authenticate with a team first.");
      if (team.trackRevealed && team.challengeId) {
        return NextResponse.json({ team: serializeFinalTeam(team, false) });
      }
      const ds = findDatasetTeam(team.id);
      let nextChallengeId = ds?.challengeId || team.challengeId;
      if (!nextChallengeId && typeof b.challengeId === "string" && b.challengeId) {
        const chosen = await db.challenge.findFirst({
          where: { id: b.challengeId, enabled: true },
        });
        if (chosen) nextChallengeId = chosen.id;
      }
      if (!nextChallengeId) {
        const firstChallenge = await db.challenge.findFirst({
          where: { enabled: true },
          orderBy: { id: "asc" },
        });
        nextChallengeId = firstChallenge?.id || "echo";
      }
      if (nextChallengeId) {
        await ensureChallengeInDb(nextChallengeId);
      }
      const updated = await db.team.update({
        where: { id: team.id },
        data: {
          trackRevealed: true,
          ...(nextChallengeId ? { challengeId: nextChallengeId } : {}),
        },
        include: teamFullInclude,
      });
      return NextResponse.json({ team: serializeFinalTeam(updated, false) });
    }
    if (route === "final/submit" && !isGet) {
      const team = await saveFinalSubmission(u.id, b, await settings());
      return NextResponse.json({ team });
    }
    if (p[0] === "final" && p[1] === "admin") {
      if (!["ADMIN", "ORGANIZER"].includes(u.role))
        throw new ApiError(403, "Administrator access is required.");
      if (p[2] === "teams" && isGet) {
        const [teams, s] = await Promise.all([
          db.team.findMany({
            include: teamFullInclude,
            orderBy: { id: "asc" },
            take: 500,
          }),
          settings(),
        ]);
        return NextResponse.json({
          teams: teams.map((t) => serializeFinalTeam(t, true)),
          finalSubmitEnabled: Boolean(
            (s as Record<string, unknown>).finalSubmitEnabled,
          ),
        });
      }
      if (p[2] === "toggle-submit" && !isGet) {
        const enabled = Boolean(b.enabled);
        const cur = await settings();
        const nextData = {
          ...(cur as Record<string, unknown>),
          finalSubmitEnabled: enabled,
        };
        await db.$transaction(async (tx) => {
          await tx.settings.upsert({
            where: { id: "event" },
            create: { id: "event", data: nextData as Prisma.InputJsonValue },
            update: { data: nextData as Prisma.InputJsonValue },
          });
          await tx.auditLog.create({
            data: {
              actorId: u.id,
              action: "final-portal:toggle-submit",
              target: enabled ? "enabled" : "disabled",
            },
          });
        });
        revalidateTag("event");
        return NextResponse.json({ finalSubmitEnabled: enabled });
      }
      if (p[2] === "team" && p[3] === "save" && !isGet)
        return NextResponse.json({
          teams: await adminSaveFinalTeam(u.id, b),
        });
      if (p[2] === "team" && p[3] === "delete" && !isGet)
        return NextResponse.json({
          teams: await adminDeleteFinalTeam(u.id, str.parse(b.teamId)),
        });
      if (p[2] === "reset-reveals" && !isGet) {
        await db.$transaction(async (tx) => {
          await tx.team.updateMany({ data: { trackRevealed: false } });
          await tx.auditLog.create({
            data: {
              actorId: u.id,
              action: "final-team:reset-reveals",
              target: "all",
            },
          });
        });
        const teams = await db.team.findMany({
          include: teamFullInclude,
          orderBy: { createdAt: "desc" },
          take: 500,
        });
        return NextResponse.json({
          teams: teams.map((t) => serializeFinalTeam(t, true)),
        });
      }
      if (p[2] === "import" && !isGet)
        return NextResponse.json({
          teams: await adminBulkImportTeams(u.id, b.teams),
        });
    }
    if (p[0] === "admin") {
      if (!["ADMIN", "ORGANIZER"].includes(u.role))
        throw new ApiError(403, "Administrator access is required.");
      const result = await admin(req, p.slice(1), b, u.id, u.role);
      return NextResponse.json(result);
    }
    throw new ApiError(404, "Endpoint not found.");
  } catch (error) {
    if (error instanceof SyntaxError)
      return NextResponse.json(
        { error: "Invalid JSON request." },
        { status: 400 },
      );
    if (error instanceof ApiError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    if (error instanceof z.ZodError)
      return NextResponse.json(
        {
          error: error.issues
            .map((i) => i.path.join(".") + ": " + i.message)
            .join("; "),
        },
        { status: 400 },
      );
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      return NextResponse.json(
        {
          error:
            "This record already exists or this place has just been taken.",
        },
        { status: 409 },
      );
    console.error(
      "API error",
      error instanceof Error ? error.name : "Unknown",
      (error as { code?: string })?.code || "",
    );
    return NextResponse.json(
      { error: "The service is temporarily unavailable. Please try again." },
      { status: 503 },
    );
  }
}
async function admin(
  req: NextRequest,
  p: string[],
  b: Record<string, unknown>,
  actorId: string,
  role: string,
) {
  const kind = p[0] || "overview";
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page")) || 1);
  const paging = { take: 25, skip: (page - 1) * 25 };
  if (req.method === "GET") {
    if (kind === "overview") {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
      const [
        participants,
        teams,
        registered,
        submitted,
        finalists,
        winners,
        certificates,
        pending,
        challengeCounts,
        statusCounts,
        participantRows,
        submissionRows,
      ] = await Promise.all([
        db.user.count({ where: { role: "PARTICIPANT" } }),
        db.team.count(),
        db.user.count({ where: { registered: true } }),
        db.submission.count({ where: { status: { not: "DRAFT" } } }),
        db.submission.count({ where: { status: "FINALIST" } }),
        db.submission.count({ where: { status: "WINNER" } }),
        db.certificate.count(),
        db.assignment.count({
          where: { submission: { evaluations: { none: { locked: true } } } },
        }),
        db.team.groupBy({ by: ["challengeId"], _count: true }),
        db.submission.groupBy({ by: ["status"], _count: true }),
        db.user.findMany({
          where: { role: "PARTICIPANT" },
          select: { profile: true, createdAt: true },
        }),
        db.submission.findMany({
          select: { data: true },
        }),
      ]);

      const regByDay = new Map<string, number>();
      const locationCounts = new Map<string, number>();
      let completedProfiles = 0;

      for (const row of participantRows) {
        if (row.createdAt > thirtyDaysAgo) {
          const day = row.createdAt.toISOString().slice(0, 10);
          regByDay.set(day, (regByDay.get(day) || 0) + 1);
        }
        const prof = (row.profile as Record<string, unknown>) || {};
        const org = String(prof.college_organization || "").trim();
        const city = String(prof.city || "").trim();
        const country = String(prof.country || "").trim();
        const skills = String(prof.technical_skills || "").trim();
        if (org && city && country && skills) completedProfiles++;
        const cityLabel = city || "Not provided";
        locationCounts.set(cityLabel, (locationCounts.get(cityLabel) || 0) + 1);
      }

      const tallyCsvField = (field: string) => {
        const counts = new Map<string, number>();
        for (const sub of submissionRows) {
          const d = (sub.data as Record<string, unknown>) || {};
          const rawVal = String(d[field] || "");
          for (const part of rawVal.split(",")) {
            const label = part.trim();
            if (label) counts.set(label, (counts.get(label) || 0) + 1);
          }
        }
        return Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 15)
          .map(([label, count]) => ({ label, count }));
      };

      const registrations = Array.from(regByDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count }));
      const locations = Array.from(locationCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([label, count]) => ({ label, count }));
      const technology = tallyCsvField("tech_stack");
      const aiTechnology = tallyCsvField("ai_technologies");
      const cloudTechnology = tallyCsvField("cloud_technologies");

      return {
        distributions: {
          "Participant locations": locations,
          "Technology usage": technology,
          "AI technology usage": aiTechnology,
          "Cloud technology usage": cloudTechnology,
        },
        stats: {
          Participants: participants,
          Teams: teams,
          "Confirmed registrations": registered,
          "Submitted projects": submitted,
          "Pending reviews": pending,
          Finalists: finalists,
          Winners: winners,
          "Certificates issued": certificates,
          "Completed profiles": completedProfiles,
        },
        challengeCounts,
        statusCounts,
        registrations,
      };
    }
    if (kind === "settings") return settings();
    let rows: unknown[] = [];
    let total = 0;
    if (kind === "participants") {
      [rows, total] = await Promise.all([
        db.user.findMany({
          ...paging,
          select: userSelect,
          orderBy: { createdAt: "desc" },
        }),
        db.user.count(),
      ]);
    } else if (kind === "teams") {
      [rows, total] = await Promise.all([
        db.team.findMany({ ...paging, include: teamInclude }),
        db.team.count(),
      ]);
    } else if (kind === "challenges") {
      [rows, total] = await Promise.all([
        db.challenge.findMany(paging),
        db.challenge.count(),
      ]);
    } else if (["submissions", "showcase"].includes(kind)) {
      [rows, total] = await Promise.all([
        db.submission.findMany({
          ...paging,
          include: { team: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        }),
        db.submission.count(),
      ]);
    } else if (["mentors", "judges"].includes(kind)) {
      [rows, total] = await Promise.all([
        db.person.findMany({ ...paging, where: { type: kind } }),
        db.person.count({ where: { type: kind } }),
      ]);
    } else if (kind === "mentor-sessions") {
      [rows, total] = await Promise.all([
        db.mentorSlot.findMany({
          ...paging,
          include: {
            mentor: true,
            booking: {
              include: { user: { select: { name: true, email: true } } },
            },
          },
        }),
        db.mentorSlot.count(),
      ]);
    } else if (kind === "evaluations") {
      [rows, total] = await Promise.all([
        db.evaluation.findMany({
          ...paging,
          include: {
            judge: { select: { name: true } },
            submission: { select: { name: true } },
          },
        }),
        db.evaluation.count(),
      ]);
    } else if (kind === "certificates") {
      [rows, total] = await Promise.all([
        db.certificate.findMany({
          ...paging,
          include: { user: { select: { name: true } } },
        }),
        db.certificate.count(),
      ]);
    } else if (kind === "audit-logs") {
      [rows, total] = await Promise.all([
        db.auditLog.findMany({ ...paging, orderBy: { createdAt: "desc" } }),
        db.auditLog.count(),
      ]);
    } else {
      [rows, total] = await Promise.all([
        db.content.findMany({
          ...paging,
          where: { kind },
          orderBy: { order: "asc" },
        }),
        db.content.count({ where: { kind } }),
      ]);
    }
    return { rows, total };
  }
  const id = typeof b.id === "string" ? b.id : undefined;
  await db.$transaction(async (tx) => {
    if (kind === "settings") {
      const data = json.parse(b.data);
      for(const key of ['start','end','submissionDeadline'])if(!data[key]||isNaN(new Date(String(data[key])).getTime()))throw new ApiError(400,`${key} requires a valid date`);
      if (data.socials)
        z.array(
          z.object({
            label: str,
            url: z
              .string()
              .url()
              .refine((v) => v.startsWith("https://")),
          }),
        )
          .max(20)
          .parse(data.socials);
      for (const key of [
        "start",
        "end",
        "registrationOpen",
        "registrationClose",
        "submissionOpen",
        "submissionDeadline",
        "judgingStart",
        "resultsDate",
        "completedDate",
      ])
        if (data[key] && isNaN(new Date(String(data[key])).getTime()))
          throw new ApiError(400, `Invalid ${key} date`);
      for (const [a, z] of [
        ["start", "end"],
        ["registrationOpen", "registrationClose"],
        ["submissionOpen", "submissionDeadline"],
      ])
        if (
          data[a] &&
          data[z] &&
          new Date(String(data[a])) >= new Date(String(data[z]))
        )
          throw new ApiError(400, `${z} must be after ${a}`);
      await tx.settings.upsert({
        where: { id: "event" },
        create: { id: "event", data: data as Prisma.InputJsonValue },
        update: { data: data as Prisma.InputJsonValue },
      });
    } else if (kind === "participants") {
      if (role !== "ADMIN")
        throw new ApiError(403, "Only admins can change roles.");
      if (id === actorId)
        throw new ApiError(409, "You cannot change your own role.");
      await tx.user.update({
        where: { id: str.parse(id) },
        data: {
          role: z
            .enum([
              "PARTICIPANT",
              "MENTOR",
              "JUDGE",
              "VOLUNTEER",
              "ORGANIZER",
              "ADMIN",
            ])
            .parse(b.role),
        },
      });
    } else if (kind === "challenges") {
      const data = z
        .object({
          id: str,
          name: str,
          subtitle: str,
          description: z.string().max(10000),
          category: str,
          difficulty: str,
          details: json,
          enabled: z.boolean().optional(),
        })
        .parse(b);
      await tx.challenge.upsert({
        where: { id: data.id },
        create: { ...data, details: data.details as Prisma.InputJsonValue },
        update: { ...data, details: data.details as Prisma.InputJsonValue },
      });
    } else if (["submissions", "showcase"].includes(kind)) {
      await tx.submission.update({
        where: { id: str.parse(id) },
        data: {
          ...(b.status
            ? {
                status: z
                  .enum([
                    "DRAFT",
                    "SUBMITTED",
                    "LOCKED",
                    "UNDER REVIEW",
                    "FINALIST",
                    "WINNER",
                  ])
                  .parse(b.status),
              }
            : {}),
          ...(typeof b.published === "boolean"
            ? { published: b.published }
            : {}),
        },
      });
    } else if (["mentors", "judges"].includes(kind)) {
      if (b.delete) await tx.person.delete({ where: { id: str.parse(id) } });
      else {
        const data = {
          name: str.parse(b.name),
          type: kind,
          data: json.parse(b.data) as Prisma.InputJsonValue,
        };
        if (id) await tx.person.update({ where: { id }, data });
        else await tx.person.create({ data });
      }
    } else if (kind === "mentor-sessions") {
      if (b.delete)
        await tx.mentorSlot.delete({ where: { id: str.parse(id) } });
      else {
        const start = z.coerce.date().parse(b.start),
          end = z.coerce.date().parse(b.end);
        if (end <= start)
          throw new ApiError(400, "Session end must follow its start.");
        const mentorId = str.parse(b.mentorId);
        if (await tx.mentorSlot.findFirst({ where: { mentorId, start: { lt: end }, end: { gt: start }, ...(id ? { id: { not: id } } : {}) } })) throw new ApiError(409, "This mentor already has a session during that time.");
        if(id)await tx.mentorSlot.update({where:{id},data:{mentorId,start,end}});else await tx.mentorSlot.create({data:{mentorId,start,end}});
      }
    } else if (kind === "assignments") {
      const judgeId = str.parse(b.judgeId);
      const judge = await tx.user.findUnique({ where: { id: judgeId } });
      if (judge?.role !== "JUDGE")
        throw new ApiError(400, "Select a user with the judge role.");
      await tx.assignment.create({
        data: { judgeId, submissionId: str.parse(b.submissionId) },
      });
    } else if (kind === "evaluations") {
      await tx.evaluation.update({
        where: { id: str.parse(id) },
        data: { locked: false },
      });
    } else if (kind === "certificates") {
      if (id)
        await tx.certificate.update({
          where: { id },
          data: { revoked: z.boolean().parse(b.revoked) },
        });
      else
        await tx.certificate.create({
          data: {
            id: "TRV26-CERT-" + randomBytes(6).toString("hex").toUpperCase(),
            userId: str.parse(b.userId),
            type: z
              .enum([
                "Participant",
                "Finalist",
                "Winner",
                "Mentor",
                "Judge",
                "Volunteer",
              ])
              .parse(b.type),
          },
        });
    } else if (
      [
        "sponsors",
        "rewards",
        "announcements",
        "timeline",
        "journey",
        "faq",
        "resources",
      ].includes(kind)
    ) {
      if (b.delete) await tx.content.delete({ where: { id: str.parse(id) } });
      else {
        const data = {
          kind,
          title: str.parse(b.title),
          data: json.parse(b.data) as Prisma.InputJsonValue,
          order: z
            .number()
            .int()
            .min(0)
            .parse(b.order || 0),
          enabled: typeof b.enabled === "boolean" ? b.enabled : true,
        };
        if (id) await tx.content.update({ where: { id }, data });
        else await tx.content.create({ data });
      }
    } else throw new ApiError(400, "Unsupported action.");
    await tx.auditLog.create({
      data: {
        actorId,
        action: kind + (b.delete ? ":delete" : ":save"),
        target: id || "new",
      },
    });
  });
  revalidateTag("event");
  return { ok: true };
}
export const GET = handle;
export const POST = handle;
