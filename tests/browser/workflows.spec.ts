import { test, expect, request as requests } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
const db = new PrismaClient();
const origin = "http://localhost:3000";
test("persisted registration, teams, submissions, judging, publication, booking and certificates", async ({
  page,
}) => {
  const original = await db.settings.findUniqueOrThrow({
    where: { id: "event" },
  });
  const suffix = Date.now().toString();
  const emails = Array.from(
    { length: 6 },
    (_, i) => `integration-${suffix}-${i}@example.test`,
  );
  const adminEmail = `admin-${suffix}@example.test`,
    judgeEmail = `judge-${suffix}@example.test`;
  const password = "Integration-test-password-2026";
  const admin = await db.user.create({
    data: {
      name: "Integration organizer",
      email: adminEmail,
      phone: "1234567890",
      passwordHash: await hash(password, 12),
      role: "ADMIN",
    },
  });
  const judge = await db.user.create({
    data: {
      name: "Integration judge",
      email: judgeEmail,
      phone: "1234567890",
      passwordHash: await hash(password, 12),
      role: "JUDGE",
    },
  });
  const contexts = [];
  let teamId = "",
    projectId = "",
    mentorId = "";
  const ctx = () =>
    requests.newContext({
      baseURL: origin,
      extraHTTPHeaders: { Origin: origin },
    });
  const a = await ctx(),
    j = await ctx();
  contexts.push(a, j);
  const post = async (c: any, p: string, d: any, status = 200) => {
    const r = await c.post("/api/" + p, { data: d });
    expect(r.status(), await r.text()).toBe(status);
    return r.json();
  };
  try {
    await post(a, "auth/login", { email: adminEmail, password });
    await post(j, "auth/login", { email: judgeEmail, password });
    await post(a, "admin/settings", {
      data: {
        ...(original.data as object),
        registrationOpen: "2026-01-01T00:00:00Z",
        registrationClose: "2099-01-01T00:00:00Z",
        submissionDeadline: "2099-12-31T00:00:00Z",
      },
    });
    const users = [];
    for (let i = 0; i < emails.length; i++) {
      const c = await ctx();
      contexts.push(c);
      users.push(c);
      await post(c, "auth/register", {
        name: `Integration builder ${i}`,
        email: emails[i],
        phone: "1234567890",
        password,
      });
    }
    const lead = users[0];
    await post(lead, "profile", {
      profile: {
        college_organization: "Test organization",
        city: "Test city",
        country: "India",
        technical_skills: "TypeScript",
      },
    });
    await post(lead, "team/create", { name: "Integration team " + suffix });
    let dashboard = await (await lead.get("/api/dashboard")).json();
    teamId = dashboard.team.id;
    expect(teamId).toMatch(/^TRV-2026-/);
    await post(lead, "team/challenge", { challengeId: "echo" });
    await post(lead, "registration/confirm", {});
    for (let i = 1; i < 6; i++)
      await post(lead, "team/invite", { email: emails[i] });
    const invitations = await Promise.all(
      users
        .slice(1)
        .map(
          async (c) =>
            (await (await c.get("/api/dashboard")).json()).invitations[0],
        ),
    );
    const joins = await Promise.all(
      users.slice(1).map((c, i) =>
        c.post("/api/team/respond", {
          data: { id: invitations[i].id, accept: true },
        }),
      ),
    );
    expect(joins.filter((r) => r.status() === 200)).toHaveLength(3);
    expect(await db.member.count({ where: { teamId } })).toBe(4);
    const forbidden = await lead.get("/api/admin/participants");
    expect(forbidden.status()).toBe(403);
    expect((await lead.get("/api/judge/submissions")).status()).toBe(403);
    const noOrigin = await requests.newContext({ baseURL: origin });
    expect(
      (
        await noOrigin.post("/api/auth/login", {
          data: { email: emails[0], password },
        })
      ).status(),
    ).toBe(403);
    await noOrigin.dispose();
    const data = {
      project_name: "Integration project",
      problem_statement: "A test problem",
      solution: "A test solution",
      detailed_description: "A complete description",
      tech_stack: "TypeScript",
      ai_technologies: "Language model",
      cloud_technologies: "Cloud storage",
      github_repository: "https://example.com/repository",
    };
    await post(lead, "submission", { data, submit: false });
    await post(lead, "submission", { data, submit: true });
    const submission = await db.submission.findUniqueOrThrow({
      where: { teamId },
    });
    projectId = submission.id;
    expect(submission.status).toBe("SUBMITTED");
    expect(
      await db.submissionVersion.count({ where: { submissionId: projectId } }),
    ).toBe(2);
    await post(a, "admin/assignments", {
      judgeId: judge.id,
      submissionId: projectId,
    });
    await post(j, "judge/evaluate", {
      submissionId: projectId,
      scores: [20, 20, 15, 15, 15, 5, 5, 5],
      comments: "Confidential evaluation",
      submit: true,
    });
    await post(
      j,
      "judge/evaluate",
      {
        submissionId: projectId,
        scores: [0, 0, 0, 0, 0, 0, 0, 0],
        comments: "Attempt to overwrite",
        submit: true,
      },
      409,
    );
    expect((await lead.get("/api/leaderboard")).status()).toBe(404);
    await post(a, "admin/submissions", {
      id: projectId,
      status: "WINNER",
      published: true,
    });
    const current = (
      await db.settings.findUniqueOrThrow({ where: { id: "event" } })
    ).data as object;
    await post(a, "admin/settings", {
      data: { ...current, leaderboardEnabled: true, resultsReleased: true },
    });
    const leaderboard = await (await lead.get("/api/leaderboard")).json();
    expect(leaderboard.find((x: any) => x.id === projectId).score).toBe(100);
    expect(JSON.stringify(leaderboard)).not.toContain("Confidential");
    expect((await lead.get("/api/showcase/" + projectId)).status()).toBe(200);
    const uid = (await (await lead.get("/api/dashboard")).json()).user.id;
    await post(a, "admin/certificates", { userId: uid, type: "Winner" });
    const certificate = await db.certificate.findFirstOrThrow({
      where: { userId: uid },
    });
    expect((await lead.get("/api/verify/" + certificate.id)).status()).toBe(
      200,
    );
    await post(a, "admin/mentors", {
      name: "Integration mentor " + suffix,
      data: { expertise: "Testing" },
    });
    const mentor = await db.person.findFirstOrThrow({
      where: { name: "Integration mentor " + suffix },
    });
    mentorId = mentor.id;
    await post(a, "admin/mentor-sessions", {
      mentorId,
      start: "2099-01-01T10:00:00Z",
      end: "2099-01-01T10:30:00Z",
    });
    const slot = await db.mentorSlot.findFirstOrThrow({ where: { mentorId } });
    const book = await Promise.all(
      users
        .slice(0, 2)
        .map((c) => c.post("/api/mentors/book", { data: { slotId: slot.id } })),
    );
    expect(book.filter((r) => r.status() === 200)).toHaveLength(1);
    await post(a, "admin/settings", {
      data: {
        ...current,
        submissionDeadline: "2026-01-02T00:00:00Z",
        submissionOpen: "2026-01-01T00:00:00Z",
      },
    });
    await post(lead, "submission", { data, submit: false }, 409);
    await post(a, "admin/announcements", {
      title: "Integration update",
      data: { message: "Private judge announcement", audience: "JUDGE" },
      enabled: true,
    });
    await page.context().addCookies((await a.storageState()).cookies);
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Registrations · last 30 days" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Participant locations" }),
    ).toBeVisible();
    await page.goto("/admin/settings");
    await expect(
      page.getByRole("button", { name: "Save event settings" }),
    ).toBeVisible();
    const participantView = await (await lead.get("/api/dashboard")).json();
    expect(JSON.stringify(participantView.announcements)).not.toContain(
      "Private judge announcement",
    );
  } finally {
    await a.post("/api/admin/settings", { data: { data: original.data } });
    await db.settings.update({
      where: { id: "event" },
      data: { data: original.data! },
    });
    if (projectId) {
      await db.evaluation.deleteMany({ where: { submissionId: projectId } });
      await db.assignment.deleteMany({ where: { submissionId: projectId } });
      await db.submissionVersion.deleteMany({
        where: { submissionId: projectId },
      });
      await db.submission.deleteMany({ where: { id: projectId } });
    }
    const ids = (
      await db.user.findMany({
        where: { email: { in: [...emails, adminEmail, judgeEmail] } },
        select: { id: true },
      })
    ).map((x) => x.id);
    await db.booking.deleteMany({ where: { userId: { in: ids } } });
    if (mentorId) await db.person.delete({ where: { id: mentorId } });
    await db.certificate.deleteMany({ where: { userId: { in: ids } } });
    if (teamId) await db.team.delete({ where: { id: teamId } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.auditLog.deleteMany({ where: { actorId: admin.id } });
    await db.content.deleteMany({ where: { title: "Integration update" } });
    await Promise.all(contexts.map((c) => c.dispose()));
    await db.$disconnect();
  }
});
