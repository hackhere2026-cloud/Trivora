import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { db, hasDatabase, withDbRetry } from "./db";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function isHttpsRequest(req: NextRequest): boolean {
  const fwd = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  return fwd === "https" || req.nextUrl.protocol === "https:";
}
export async function currentUser() {
  if (!hasDatabase()) return null;
  const token = (await cookies()).get("trivora_session")?.value;
  if (!token) return null;
  const session = await withDbRetry(() =>
    db.session.findUnique({
      where: { id: digest(token) },
      include: { user: true },
    }),
  );
  return session && session.expiresAt > new Date() ? session.user : null;
}
export async function createSession(userId: string, secureCookie?: boolean) {
  const token = randomBytes(32).toString("hex");
  await withDbRetry(() =>
    db.session.create({
      data: {
        id: digest(token),
        userId,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    }),
  );
  const secure =
    typeof secureCookie === "boolean"
      ? secureCookie
      : process.env.NODE_ENV === "production" &&
        !String(process.env.APP_URL || "").startsWith("http://localhost");
  (await cookies()).set("trivora_session", token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
}
export async function rateLimit(key: string, limit = 10) {
  const now = new Date();
  const nextReset = new Date(now.getTime() + 15 * 60000);
  let count = 1;
  try {
    const existing = await db.rateLimit.findUnique({ where: { key } });
    if (!existing || existing.resetAt < now) {
      try {
        await db.rateLimit.upsert({
          where: { key },
          create: { key, count: 1, resetAt: nextReset },
          update: { count: 1, resetAt: nextReset },
        });
      } catch {
        const updated = await db.rateLimit.update({
          where: { key },
          data: { count: { increment: 1 } },
        });
        count = updated.count;
      }
    } else {
      const updated = await db.rateLimit.update({
        where: { key },
        data: { count: { increment: 1 } },
      });
      count = updated.count;
    }
  } catch (err) {
    console.warn("RateLimit check bypassed on DB error:", (err as Error)?.message);
    return;
  }
  if (count > limit)
    throw new ApiError(
      429,
      "Too many attempts. Please try again in 15 minutes.",
    );
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function sendToken(userId: string, email: string, type: string) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return false;
  const token = randomBytes(32).toString("hex");
  await db.token.create({
    data: {
      id: digest(token),
      userId,
      type,
      expiresAt: new Date(Date.now() + 3600000),
    },
  });
  const url = `${process.env.APP_URL}/${type === "RESET" ? "reset-password" : "verify-email"}?token=${token}`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: email,
      subject:
        type === "RESET"
          ? "Reset your TRIVORA password"
          : "Verify your TRIVORA email",
      text: `Continue securely: ${url}\nThis link expires in one hour.`,
    }),
  });
  if (!response.ok)
    throw new ApiError(
      503,
      "Email delivery is temporarily unavailable. Please try again.",
    );
  return true;
}
export function publicUser(u: {
  id: string;
  name: string;
  email: string;
  role: string;
  verified: boolean;
  profile: unknown;
  registered: boolean;
}) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    verified: u.verified,
    profile: u.profile,
    registered: u.registered,
  };
}
