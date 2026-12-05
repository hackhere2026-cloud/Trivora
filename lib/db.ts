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
    if (clean && isMongoUrl(clean)) return clean;
  }
  for (const [key, val] of Object.entries(process.env)) {
    if (!key.toUpperCase().includes("MONGO")) continue;
    const clean = cleanEnvUrl(val);
    if (clean && isMongoUrl(clean)) return clean;
  }
  return "";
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
