import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { db } from "../lib/db";
import {
  challenges,
  eventDefaults,
  faqs,
  journey,
  rewardDefaults,
  timelineDefaults,
} from "../lib/content";
import { loadDatasetTeams } from "../lib/dataset";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
async function main() {
  const initialized = await db.settings.findUnique({ where: { id: "event" } });
  if (!initialized) {
    await db.settings.upsert({
      where: { id: "event" },
      create: { id: "event", data: eventDefaults },
      update: {},
    });
    for (const c of challenges)
      await db.challenge.upsert({
        where: { id: c.id },
        create: { ...c, details: c.details as never },
        update: {},
      });
    for (const [i, [title, answer]] of faqs.entries())
      await db.content.upsert({
        where: { id: `faq-${i}` },
        create: {
          id: `faq-${i}`,
          kind: "faq",
          title,
          data: { answer },
          order: i,
        },
        update: {},
      });
    for (const [i, [time, title, description]] of journey.entries())
      await db.content.upsert({
        where: { id: `journey-${i}` },
        create: {
          id: `journey-${i}`,
          kind: "journey",
          title,
          data: { time, description },
          order: i,
        },
        update: {},
      });
    for (const [i, t] of timelineDefaults.entries())
      await db.content.upsert({
        where: { id: `timeline-${i}` },
        create: {
          id: `timeline-${i}`,
          kind: "timeline",
          title: t.title,
          data: {
            date: t.date,
            label: t.label,
            description: t.description,
          },
          order: i,
        },
        update: {},
      });
  }
  for (const [i, r] of rewardDefaults.entries())
    await db.content.upsert({
      where: { id: `reward-${i}` },
      create: {
        id: `reward-${i}`,
        kind: "rewards",
        title: r.title,
        data: {
          badge: r.badge,
          description: r.description,
          amount: r.amount,
          featured: r.featured,
          perks: "",
          sponsor: "",
          icon: "trophy",
        },
        order: i,
      },
      update: {
        title: r.title,
        data: {
          badge: r.badge,
          description: r.description,
          amount: r.amount,
          featured: r.featured,
          perks: "",
          sponsor: "",
          icon: "trophy",
        },
      },
    });
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (process.env.ADMIN_PASSWORD.length < 12)
      throw Error("Admin password must have at least 12 characters");
    await db.user.upsert({
      where: { email: process.env.ADMIN_EMAIL.toLowerCase() },
      create: {
        name: "Organizer",
        email: process.env.ADMIN_EMAIL.toLowerCase(),
        phone: "",
        passwordHash: await hash(process.env.ADMIN_PASSWORD, 12),
        role: "ADMIN",
        verified: true,
      },
      update: {},
    });
  }
  const datasetTeams = loadDatasetTeams();
  if (datasetTeams.length) {
    const defaultHash = await hash(randomBytes(24).toString("hex"), 8);
    for (const ds of datasetTeams) {
      const slug = ds.id.toLowerCase().replace(/[^a-z0-9]/g, "");
      const email = `${slug}@team.trivora.local`;
      const leader = await db.user.upsert({
        where: { email },
        create: {
          name: ds.leaderName || ds.name,
          email,
          phone: "",
          passwordHash: defaultHash,
          registered: true,
        },
        update: { name: ds.leaderName || ds.name },
      });
      await db.team.upsert({
        where: { id: ds.id },
        create: {
          id: ds.id,
          name: ds.name,
          leaderId: leader.id,
          passcode: ds.password,
          teamSize: ds.teamSize,
          floor: ds.floor,
          member1: ds.member1,
          member2: ds.member2,
          member3: ds.member3,
          challengeId: ds.challengeId,
          trackRevealed: true,
        },
        update: {
          name: ds.name,
          passcode: ds.password,
          teamSize: ds.teamSize,
          floor: ds.floor,
          member1: ds.member1,
          member2: ds.member2,
          member3: ds.member3,
          trackRevealed: true,
          ...(ds.challengeId ? { challengeId: ds.challengeId } : {}),
        },
      });
      const existingMember = await db.member.findUnique({
        where: { userId: leader.id },
      });
      if (!existingMember) {
        await db.member.create({ data: { userId: leader.id, teamId: ds.id } });
      }
    }
  }
  console.log(
    `Official event content seeded (${datasetTeams.length} dataset teams synced).`,
  );
}
main().finally(() => db.$disconnect());
