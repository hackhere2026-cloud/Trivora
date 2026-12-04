import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { db } from "../lib/db";
import { challenges, eventDefaults, faqs, journey } from "../lib/content";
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
    for (const [i, title] of [
      "Registration Opens",
      "Registration Closes",
      "Team Formation",
      "Challenge Selection",
      "Hackathon Begins",
      "Build Phase",
      "Submission Deadline",
      "Judging",
      "Final Presentation",
      "Results",
      "Certificates",
    ].entries())
      await db.content.upsert({
        where: { id: `timeline-${i}` },
        create: {
          id: `timeline-${i}`,
          kind: "timeline",
          title,
          data: {
            date:
              i === 4 ? eventDefaults.start : i === 6 ? eventDefaults.end : "",
            description: "Details coming soon",
          },
          order: i,
        },
        update: {},
      });
    for (const [i, title] of [
      "Grand Winner",
      "First Runner-Up",
      "Second Runner-Up",
      "Best AI Innovation",
      "Best Cloud Solution",
      "Best Social Impact",
      "Best Technical Implementation",
      "Best UI/UX",
      "People’s Choice",
    ].entries())
      await db.content.upsert({
        where: { id: `reward-${i}` },
        create: {
          id: `reward-${i}`,
          kind: "rewards",
          title,
          data: {
            description: "Reward details coming soon",
            amount: "",
            perks: "",
            sponsor: "",
            icon: "trophy",
          },
          order: i,
        },
        update: {},
      });
  }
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
  console.log(
    "Official event content seeded. No fictional participants, partners, or judges created.",
  );
}
main().finally(() => db.$disconnect());
