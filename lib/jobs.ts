import { db } from "./db";
import { submissionLocked } from "./rules";
import { eventDefaults } from "./content";
export async function runJobs() {
  const settings =
    ((await db.settings.findUnique({ where: { id: "event" } }))?.data as Record<
      string,
      unknown
    >) || eventDefaults;
  if (submissionLocked(settings))
    await db.submission.updateMany({
      where: { status: { in: ["DRAFT", "SUBMITTED"] } },
      data: { status: "LOCKED" },
    });
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.token.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.rateLimit.deleteMany({
    where: { resetAt: { lt: new Date(Date.now() - 86400000) } },
  });
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    return { processed: 0, emailConfigured: false };
  await db.emailJob.updateMany({
    where: {
      status: "PROCESSING",
      availableAt: { lt: new Date(Date.now() - 10 * 60000) },
    },
    data: { status: "PENDING" },
  });
  let processed = 0;
  for (let i = 0; i < 5; i++) {
    const job = await db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "EmailJob" WHERE status='PENDING' AND "availableAt" <= NOW() ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
      if (!rows.length) return null;
      return tx.emailJob.update({
        where: { id: rows[0].id },
        data: {
          status: "PROCESSING",
          attempts: { increment: 1 },
          availableAt: new Date(),
        },
      });
    });
    if (!job) break;
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": job.id,
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: job.to,
          subject: job.subject,
          text: job.text,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw Error("Delivery failed");
      await db.emailJob.update({
        where: { id: job.id },
        data: { status: "SENT" },
      });
      processed++;
    } catch {
      await db.emailJob.update({
        where: { id: job.id },
        data: {
          status: job.attempts >= 5 ? "FAILED" : "PENDING",
          availableAt: new Date(Date.now() + Math.pow(2, job.attempts) * 60000),
        },
      });
    }
  }
  return { processed, emailConfigured: true };
}
