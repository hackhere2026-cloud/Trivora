import { PrismaClient } from "@prisma/client";

function isMongoUrl(url: string): boolean {
  return url.startsWith("mongodb://") || url.startsWith("mongodb+srv://");
}

/** Returns a valid MongoDB Atlas connection URL from DATABASE_URL, MONGODB_URI, or MONGO_URI. */
export function databaseUrl(): string {
  const candidates = [
    process.env.MONGODB_URI,
    process.env.MONGO_URI,
    process.env.DATABASE_URL,
  ];
  for (const raw of candidates) {
    const clean = (raw || "").trim();
    if (clean && isMongoUrl(clean)) return clean;
  }
  return "";
}

/** Returns true when a MongoDB connection string is configured. */
export function hasDatabase(): boolean {
  return Boolean(databaseUrl());
}

const globalDb = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaUrl?: string;
};

const resolvedUrl = databaseUrl();
export const db =
  globalDb.prisma && globalDb.prismaUrl === resolvedUrl
    ? globalDb.prisma
    : resolvedUrl
      ? new PrismaClient({ datasources: { db: { url: resolvedUrl } } })
      : (new Proxy(
          {},
          {
            get() {
              throw new Error(
                "MongoDB Atlas connection string is not configured.",
              );
            },
          },
        ) as unknown as PrismaClient);

if (process.env.NODE_ENV !== "production" && resolvedUrl) {
  globalDb.prisma = db;
  globalDb.prismaUrl = resolvedUrl;
}
