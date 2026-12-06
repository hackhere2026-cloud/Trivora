import { PrismaClient } from "@prisma/client";

function isMongoUrl(url: string): boolean {
  return url.startsWith("mongodb://") || url.startsWith("mongodb+srv://");
}

function cleanEnvUrl(raw?: string): string {
  let s = (raw || "").trim();
  s = s.replace(/^["']+|["']+$/g, "").trim();
  s = s.replace(/^[A-Z0-9_]+\s*=\s*/i, "").trim();
  s = s.replace(/^["']+|["']+$/g, "").trim();
  return s;
}

function tuneMongoUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const defaults: Record<string, string> = {
      maxPoolSize: "5",
      maxIdleTimeMS: "30000",
      serverSelectionTimeoutMS: "10000",
      connectTimeoutMS: "10000",
      socketTimeoutMS: "20000",
      retryWrites: "true",
      retryReads: "true",
    };
    for (const [k, v] of Object.entries(defaults)) {
      if (!parsed.searchParams.has(k)) parsed.searchParams.set(k, v);
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

/** Returns a valid MongoDB Atlas connection URL from any supported env variable. */
export function databaseUrl(): string {
  const primary = [
    process.env.MONGODB_URI,
    process.env.MONGO_URI,
    process.env.MONGODB_URL,
    process.env.MONGO_URL,
    process.env.ATLAS_URI,
    process.env.DATABASE_URL,
  ];
  for (const raw of primary) {
    const clean = cleanEnvUrl(raw);
    if (clean && isMongoUrl(clean)) return tuneMongoUrl(clean);
  }
  for (const [key, val] of Object.entries(process.env)) {
    if (!key.toUpperCase().includes("MONGO")) continue;
    const clean = cleanEnvUrl(val);
    if (clean && isMongoUrl(clean)) return tuneMongoUrl(clean);
  }
  return "";
}

const TRANSIENT_PRISMA_CODES = new Set([
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "P2028",
  "P2034",
]);

/** Returns true when an error is a transient MongoDB/Prisma connection or write-conflict error. */
export function isTransientDbError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  if (code && TRANSIENT_PRISMA_CODES.has(code)) return true;
  const name = (error as { name?: string }).name || "";
  const msg = ((error as { message?: string }).message || "").toLowerCase();
  if (name === "PrismaClientInitializationError") return true;
  return (
    msg.includes("write conflict") ||
    msg.includes("deadlock") ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("socket") ||
    msg.includes("server selection") ||
    msg.includes("connection pool")
  );
}

/** Retries transient MongoDB Atlas connection or transaction conflict errors. */
export async function withDbRetry<T>(
  fn: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i === attempts - 1 || !isTransientDbError(error)) throw error;
      await new Promise((r) => setTimeout(r, 90 * (i + 1)));
    }
  }
  throw lastError;
}

/** Returns true when a MongoDB connection string is configured. */
export function hasDatabase(): boolean {
  return Boolean(databaseUrl());
}

/** Safe non-secret diagnostic summary of database environment variables. */
export function getDbDiagnostic() {
  const classify = (raw?: string) => {
    const clean = cleanEnvUrl(raw);
    if (!clean) return "empty";
    if (isMongoUrl(clean)) return "mongodb";
    if (clean.startsWith("postgres")) return "postgresql";
    return "other";
  };
  return {
    vercelEnv: process.env.VERCEL_ENV || "local",
    databaseUrl: classify(process.env.DATABASE_URL),
    mongodbUri: classify(process.env.MONGODB_URI),
    mongoKeysPresent: Object.keys(process.env).filter((k) =>
      k.toUpperCase().includes("MONGO"),
    ),
  };
}

const globalDb = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaUrl?: string;
};

function getPrismaClient(): PrismaClient {
  const url = databaseUrl();
  if (!url) {
    throw new Error("MongoDB Atlas connection string is not configured.");
  }
  if (!globalDb.prisma || globalDb.prismaUrl !== url) {
    globalDb.prisma = new PrismaClient({ datasources: { db: { url } } });
    globalDb.prismaUrl = url;
  }
  return globalDb.prisma;
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const val = Reflect.get(client, prop, client);
    return typeof val === "function" ? val.bind(client) : val;
  },
});
