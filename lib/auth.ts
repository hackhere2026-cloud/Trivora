import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { db } from "./db";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function currentUser() {
  if (!process.env.DATABASE_URL) return null;
  const token = (await cookies()).get("trivora_session")?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: digest(token) },
    include: { user: true },
  });
  return session && session.expiresAt > new Date() ? session.user : null;
}
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await db.session.create({
    data: {
      id: digest(token),
      userId,
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  (await cookies()).set("trivora_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
}
export async function rateLimit(key: string, limit = 10) {
  const rows = await db.$queryRaw<
    { count: number }[]
  >`INSERT INTO "RateLimit" (key,count,"resetAt") VALUES (${key},1,NOW()+INTERVAL '15 minutes') ON CONFLICT (key) DO UPDATE SET count=CASE WHEN "RateLimit"."resetAt" < NOW() THEN 1 ELSE "RateLimit".count+1 END, "resetAt"=CASE WHEN "RateLimit"."resetAt" < NOW() THEN NOW()+INTERVAL '15 minutes' ELSE "RateLimit"."resetAt" END RETURNING count`;
  const row = rows[0];
  if (row.count > limit)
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
