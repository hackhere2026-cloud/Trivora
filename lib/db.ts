import { PrismaClient } from "@prisma/client";

/** Returns the configured MongoDB Atlas URL from DATABASE_URL or MONGODB_URI. */
export function databaseUrl(): string {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.MONGODB_URI?.trim() ||
    ""
  );
}

/** Returns true when a database connection string is configured. */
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
    : new PrismaClient(
        resolvedUrl
          ? { datasources: { db: { url: resolvedUrl } } }
          : undefined,
      );

if (process.env.NODE_ENV !== "production") {
  globalDb.prisma = db;
  globalDb.prismaUrl = resolvedUrl;
}
