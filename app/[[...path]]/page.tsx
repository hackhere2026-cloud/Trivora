import Link from "next/link";
import { REGISTRATION_URL } from "@/lib/registration";
import { notFound, redirect } from "next/navigation";
import { Header, Footer, Label, Button, FAQList } from "@/components/ui";
import {
  Home,
  About,
  Why,
  Theme,
  ChallengeArena,
  Journey,
  Rewards,
  People,
  Sponsors,
  FinalCTA,
  PublicData,
} from "@/components/public";
import AuthForm from "@/components/auth-form";
import { Workspace } from "@/components/workspace";
import { FinalPortal } from "@/components/final-portal";
import {
  Showcase,
  VerifyCertificate,
  Leaderboard,
} from "@/components/showcase";
import { getPublicData } from "@/lib/public-data";
export const dynamic = "force-dynamic";
const known = [
  "about",
  "challenges",
  "timeline",
  "rewards",
  "mentors",
  "judges",
  "sponsors",
  "sponsorship",
  "showcase",
  "faq",
  "register",
  "login",
  "forgot-password",
  "reset-password",
  "verify-email",
  "dashboard",
  "profile",
  "judge",
  "admin",
  "final",
  "verify",
  "leaderboard",
  "privacy",
  "terms",
  "code-of-conduct",
];
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const p = (await params).path || [];
  return {
    title: p.length
      ? p[0].replaceAll("-", " ").replace(/\b\w/g, (x) => x.toUpperCase())
      : undefined,
    robots: ["dashboard", "admin", "judge", "profile", "final"].includes(p[0])
      ? { index: false, follow: false }
      : undefined,
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const parts = (await params).path || [];
  const path = "/" + parts.join("/");
  const root = parts[0];
  if (root === "register" && parts.length === 1) redirect(REGISTRATION_URL);
  if (root && !known.includes(root)) notFound();
  if (
    parts.length > 1 &&
    ![
      "challenges",
      "showcase",
      "verify",
      "admin",
      "dashboard",
      "judge",
    ].includes(root)
  )
    notFound();
  if (
    parts.length > 2 &&
    !(root === "judge" && parts[1] === "evaluate" && parts.length === 3)
  )
    notFound();
  const data = (await getPublicData()) as unknown as PublicData;
  let content: React.ReactNode;
  if (!root) content = <Home data={data} />;
  else if (
    [
      "register",
      "login",
      "forgot-password",
      "reset-password",
      "verify-email",
    ].includes(root)
  )
    return (
      <>
        <Header />
        <AuthForm mode={root} />
        <Footer socials={data.settings.socials} />
      </>
    );
  else if (root === "final")
    return (
      <>
        <Header />
        <FinalPortal data={data} />
        <Footer socials={data.settings.socials} />
      </>
    );
  else if (["dashboard", "admin", "judge", "profile"].includes(root)) {
    const allowed =
      root === "dashboard"
        ? [
            "team",
            "challenge",
            "submission",
            "mentors",
            "announcements",
            "resources",
            "certificate",
          ]
        : root === "admin"
          ? [
              "participants",
              "teams",
              "challenges",
              "submissions",
              "mentors",
              "mentor-sessions",
              "judges",
              "evaluations",
              "sponsors",
              "announcements",
              "timeline",
              "journey",
              "rewards",
              "certificates",
              "showcase",
              "faq",
              "resources",
              "settings",
              "audit-logs",
            ]
          : root === "judge"
            ? ["submissions", "evaluate"]
            : [];
    if (parts[1] && !allowed.includes(parts[1])) notFound();
    return (
      <>
        <Header />
        <Workspace path={path} data={data} />
      </>
    );
  } else if (root === "challenges" && parts[1]) {
    const c = data.challenges.find((x) => x.id === parts[1]);
    if (!c) notFound();
    content = (
      <>
        <Intro title={c.name} subtitle={c.subtitle} />
        <section className="section detail-grid">
          <div>
            {[
              ["problem", "The challenge"],
              ["outcome", "Expected outcome"],
              ["ai", "AI requirements"],
              ["cloud", "Cloud requirements"],
              ["technologies", "Recommended technologies"],
              ["rules", "Rules of the arena"],
              ["evaluation", "Evaluation criteria"],
              ["resources", "Resources"],
            ].map(([key, label]) => (
              <div className="detail-block" key={key}>
                <h3>{label}</h3>
                <p>{String(c.details[key] || "Details coming soon.")}</p>
              </div>
            ))}
          </div>
          <aside className="panel detail-sidebar">
            <Label>YOUR NEXT FRONTIER</Label>
            <h3>{c.subtitle}</h3>
            <p>{c.description}</p>
            <span className="pill">
              {c.category} / {c.difficulty}
            </span>
            {(c.id === "echo" || c.id === "sentinel") && (
              <a
                href={"/api/problem-statement/" + c.id}
                download={c.name + ".pdf"}
                className="button primary"
                style={{ width: "100%", justifyContent: "center" }}
              >
                Download {c.name} PDF
              </a>
            )}
            <Button href="/dashboard/challenge">Select challenge</Button>
            <Link
              className="text-link"
              href="/challenges"
              style={{ marginTop: 20 }}
            >
              Explore all challenges ↗
            </Link>
          </aside>
        </section>
      </>
    );
  } else if (root === "challenges")
    content = <ChallengeArena data={data} full />;
  else if (root === "about")
    content = (
      <>
        <About data={data} full />
        <Why />
        <Theme />
        <FinalCTA settings={data.settings} />
      </>
    );
  else if (root === "timeline") {
    const list = data.content.filter((c) => c.kind === "timeline");
    const fallback = [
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
    ].map((title, i) => ({
      title,
      data: {
        date:
          i === 4
            ? data.settings.start
            : i === 6
              ? data.settings.submissionDeadline
              : "",
        description: "Details coming soon.",
      },
    }));
    content = (
      <>
        <Intro
          title="MAKE EVERY HOUR COUNT."
          subtitle="From your first idea to your final presentation. Your TRIVORA journey, mapped out."
        />
        <section className="section">
          <Label>EVENT MILESTONES / ALL TIMES SHOWN IN IST</Label>
          <div className="schedule-list">
            {(list.length ? list : fallback).map((t, i) => (
              <div className="schedule-row" key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>{t.title}</h3>
                  <p>{String(t.data.description || "")}</p>
                </div>
                <time>
                  {t.data.date
                    ? new Date(String(t.data.date)).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }) + " IST"
                    : "Coming soon"}
                </time>
              </div>
            ))}
          </div>
        </section>
        <Journey data={data} />
      </>
    );
  } else if (root === "rewards") content = <Rewards data={data} />;
  else if (root === "mentors" || root === "judges")
    content = <People data={data} type={root} />;
  else if (root === "sponsors" || root === "sponsorship")
    content = <Sponsors data={data} full />;
  else if (root === "faq")
    content = (
      <>
        <Intro
          title="CURIOUS? GOOD."
          subtitle="Everything you need to know before your next breakthrough."
        />
        <section className="section" style={{ maxWidth: 1000 }}>
          <FAQList items={data.content.filter((c) => c.kind === "faq")} />
        </section>
      </>
    );
  else if (root === "showcase")
    content = (
      <>
        <Intro
          title="IDEAS INTO EXISTENCE."
          subtitle="Explore the intelligent systems built at TRIVORA. Ambition, made real."
        />
        <Showcase data={data} id={parts[1]} />
      </>
    );
  else if (root === "verify") {
    if (!parts[1]) notFound();
    content = (
      <>
        <Intro
          title="RECOGNITION. VERIFIED."
          subtitle="A permanent record of your contribution to TRIVORA."
        />
        <VerifyCertificate id={parts[1]} />
      </>
    );
  } else if (root === "leaderboard")
    content = (
      <>
        <Intro
          title="THE NEXT GENERATION."
          subtitle="The builders and breakthroughs recognized at TRIVORA 2026."
        />
        <Leaderboard />
      </>
    );
  else content = <Legal kind={root} />;
  return (
    <>
      <Header />
      <main id="main">{content}</main>
      <Footer socials={data.settings.socials} />
    </>
  );
}
function Intro({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="page-intro">
      <div className="breadcrumbs">
        <Link href="/">TRIVORA</Link>
        <span>/</span>
        <span>2026</span>
      </div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </div>
  );
}
function Legal({ kind }: { kind: string }) {
  const title =
    kind === "privacy"
      ? "Privacy Policy"
      : kind === "terms"
        ? "Participation Terms"
        : "Code of Conduct";
  const sections =
    kind === "privacy"
      ? [
          [
            "Information we use",
            "TRIVORA collects account details, participant profiles, team membership, project submissions, session bookings, and event evaluations to operate the hackathon. Passwords are stored as one-way hashes.",
          ],
          [
            "Visibility and access",
            "Your team can see its members’ names and email addresses. Assigned judges and authorized organizers can review submissions. Projects appear publicly only when published by organizers. Confidential judge comments are not public. Certificate verification displays the recipient’s name, certificate type, and issue date.",
          ],
          [
            "Service providers",
            "Hosting, PostgreSQL, configured email delivery, and configured object storage providers process the data needed to provide their services. The deployed service’s provider details and data retention schedule must be finalized by the organizer before registration opens.",
          ],
          [
            "Your information",
            "You can update your profile in your dashboard. Contact HackHere through the official event contact channel, once announced, for access or deletion requests.",
          ],
        ]
      : kind === "terms"
        ? [
            [
              "Participation",
              "TRIVORA 2026 is a national-level 24-hour innovation hackathon presented by HackHere. Teams consist of one to four participants. Registration is confirmed after account, profile, team, and challenge steps are completed.",
            ],
            [
              "Your work",
              "You retain ownership of your original work. Submit only material you have permission to use. Disclose pre-existing components, datasets, models, and third-party dependencies. Provide working links and accurate descriptions.",
            ],
            [
              "Evaluation",
              "Projects are assessed using the published 100-point rubric. Organizers assign judges, enforce deadlines, and release results. Publishing a project permits its display in the event showcase.",
            ],
            [
              "Event details",
              "Venue, registration fee, prizes, and partner information are subject to official announcement. The organizer must review and finalize these terms and the contact channel before opening registration.",
            ],
          ]
        : [
            [
              "Respect every builder",
              "Treat participants, mentors, judges, volunteers, and organizers with respect. Harassment, discrimination, intimidation, and unwanted contact are not acceptable.",
            ],
            [
              "Build responsibly",
              "Do not attack third-party systems, expose private data, plagiarize, or misrepresent your work. Follow the licensing and usage terms of the tools and data you use.",
            ],
            [
              "Compete fairly",
              "Respect the build window, team size, submission rules, and judging process. Credit contributions and disclose external assistance.",
            ],
            [
              "Getting help",
              "Raise concerns with an identified HackHere organizer or volunteer. Organizers may investigate incidents and remove participants who violate event rules. The official reporting contact will be announced before the event.",
            ],
          ];
  return (
    <>
      <Intro
        title={title}
        subtitle="A thoughtful foundation for building together. Event policy draft · September 2026."
      />
      <section className="section legal-copy">
        {sections.map(([h, p]) => (
          <div key={h}>
            <h3>{h}</h3>
            <p>{p}</p>
          </div>
        ))}
      </section>
    </>
  );
}
