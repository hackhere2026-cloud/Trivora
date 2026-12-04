import { unstable_cache } from "next/cache";
import { db } from "./db";
import { challenges, eventDefaults, faqs, journey } from "./content";
export const getPublicData = unstable_cache(
  async () => {
    if (!process.env.DATABASE_URL)
      return {
        settings: eventDefaults,
        challenges,
        content: [
          ...faqs.map(([title, answer], i) => ({
            id: `faq-${i}`,
            kind: "faq",
            title,
            data: { answer },
            order: i,
          })),
          ...journey.map(([time, title, description], i) => ({
            id: `journey-${i}`,
            kind: "journey",
            title,
            data: { time, description },
            order: i,
          })),
        ],
        people: [],
        projects: [],
        connected: false,
      };
    const [settings, tracks, content, people, projects] = await Promise.all([
      db.settings.findUnique({ where: { id: "event" } }),
      db.challenge.findMany({
        where: { enabled: true },
        orderBy: { id: "asc" },
        take: 100,
      }),
      db.content.findMany({
        where: { enabled: true, kind: { not: "announcements" } },
        orderBy: { order: "asc" },
        take: 300,
      }),
      db.person.findMany({ take: 100 }),
      db.submission.findMany({
        where: { published: true, status: { not: "DRAFT" } },
        select: {
          id: true,
          name: true,
          description: true,
          team: { select: { name: true } },
        },
        take: 3,
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return {
      settings: { ...eventDefaults, ...((settings?.data as object) || {}) },
      challenges: tracks.sort(
        (a, b) =>
          Number((a.details as Record<string, unknown>).number || 99) -
          Number((b.details as Record<string, unknown>).number || 99),
      ),
      content,
      people,
      projects,
      connected: true,
    };
  },
  ["public-event"],
  { revalidate: 60, tags: ["event"] },
);
