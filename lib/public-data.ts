import { unstable_cache } from "next/cache";
import { db, hasDatabase, withDbRetry } from "./db";
import {
  challenges,
  eventDefaults,
  faqs,
  journey,
  rewardDefaults,
  timelineDefaults,
} from "./content";

function buildDefaultContent() {
  return [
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
    ...timelineDefaults.map((t, i) => ({
      id: `timeline-${i}`,
      kind: "timeline",
      title: t.title,
      data: { date: t.date, label: t.label, description: t.description },
      order: i,
    })),
    ...rewardDefaults.map((r, i) => ({
      id: `reward-${i}`,
      kind: "rewards",
      title: r.title,
      data: {
        badge: r.badge,
        amount: r.amount,
        description: r.description,
        featured: r.featured,
      },
      order: i,
    })),
  ];
}

const getCachedPublicData = unstable_cache(
  async () => {
    const defaultContent = buildDefaultContent();
    const [settings, tracks, content, people, projects] = await withDbRetry(() =>
      Promise.all([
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
      ]),
    );

    const resolvedTracks = tracks.length ? tracks : challenges;
    const presentKinds = new Set(content.map((c) => c.kind));
    const mergedContent = [
      ...content,
      ...defaultContent.filter((d) => !presentKinds.has(d.kind)),
    ];

    return {
      settings: { ...eventDefaults, ...((settings?.data as object) || {}) },
      challenges: [...resolvedTracks].sort(
        (a, b) =>
          Number((a.details as Record<string, unknown>).number || 99) -
          Number((b.details as Record<string, unknown>).number || 99),
      ),
      content: mergedContent,
      people,
      projects,
      connected: true,
    };
  },
  ["public-event"],
  { revalidate: 60, tags: ["event"] },
);

export async function getPublicData() {
  const defaultContent = buildDefaultContent();
  if (!hasDatabase()) {
    return {
      settings: eventDefaults,
      challenges,
      content: defaultContent,
      people: [],
      projects: [],
      connected: false,
    };
  }
  try {
    return await getCachedPublicData();
  } catch {
    return {
      settings: eventDefaults,
      challenges,
      content: defaultContent,
      people: [],
      projects: [],
      connected: false,
    };
  }
}
