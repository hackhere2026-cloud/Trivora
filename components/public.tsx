"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Cpu,
  Cloud,
  Layers,
  Workflow,
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Command,
  MoveUpRight,
  GitBranch,
  Scan,
  Network,
  Zap,
  Trophy,
  Globe,
  Code2,
  Search,
} from "lucide-react";
import Core from "./core";
import { Wordmark } from "./wordmark";
import { safeUrl } from "@/lib/rules";
import { Button, Label, Countdown, FAQList, Empty } from "./ui";
import {
  ChallengeData,
  eventDefaults,
  journey as defaultJourney,
} from "@/lib/content";
export type PublicData = {
  settings: typeof eventDefaults;
  challenges: ChallengeData[];
  content: {
    id: string;
    kind: string;
    title: string;
    data: Record<string, unknown>;
    order: number;
  }[];
  people: {
    id: string;
    type: string;
    name: string;
    data: Record<string, unknown>;
  }[];
  projects: {
    id: string;
    name: string;
    description: string;
    team: { name: string };
  }[];
  connected: boolean;
};
const trackIcons = [Layers, Scan, Workflow, Cloud, GitBranch, Network];
export function ChallengeCard({ c, i }: { c: ChallengeData; i: number }) {
  const Icon = trackIcons[i % trackIcons.length];
  return (
    <Link
      href={"/challenges/" + c.id}
      className={"challenge-card track-" + (i % 3)}
    >
      <div className="card-top">
        <span>TRV / {String(i + 1).padStart(2, "0")}</span>
        <ArrowUpRight size={18} />
      </div>
      <div className="track-icon">
        <Icon size={29} strokeWidth={1.3} />
      </div>
      <span className="track-category">{c.category}</span>
      <h3>{c.name}</h3>
      <h4>{c.subtitle}</h4>
      <p>{c.description}</p>
      <div className="card-bottom">
        <span>
          <i /> {c.difficulty}
        </span>
        <span>
          Explore challenge <ArrowRight size={14} />
        </span>
      </div>
    </Link>
  );
}
export function ChallengeArena({
  data,
  full = false,
}: {
  data: PublicData;
  full?: boolean;
}) {
  const [category, setCategory] = useState("All tracks");
  const [query, setQuery] = useState("");
  const tracks = data.challenges.filter(
    (c) =>
      (category === "All tracks" || c.category === category) &&
      `${c.name} ${c.subtitle} ${c.description}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <section
      className={"section arena " + (full ? "standalone" : "")}
      id="challenges"
    >
      <div className="section-heading">
        <div>
          <Label>04 // CHALLENGE ARENA</Label>
          <h2>
            BIG PROBLEMS.
            <br />
            <span className="dim">BOLDER POSSIBILITIES.</span>
          </h2>
        </div>
        <div className="section-aside">
          <p>
            Choose your frontier. Bring a fresh perspective.
            <br />
            Build something that moves the world forward.
          </p>
          {!full && (
            <Link className="text-link" href="/challenges">
              Explore all 13 challenges <ArrowUpRight size={16} />
            </Link>
          )}
        </div>
      </div>
      {full && (
        <div className="filter-row">
          <div className="tabs">
            {["All tracks", "Generative AI", "Cloud", "AI × Cloud"].map((x) => (
              <button
                className={x === category ? "selected" : ""}
                key={x}
                onClick={() => setCategory(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label="Search challenges"
              placeholder="Find your challenge…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      )}
      <div className="challenge-grid">
        {tracks.slice(0, full ? 100 : 3).map((c, i) => (
          <ChallengeCard c={c} i={i} key={c.id} />
        ))}
      </div>
      {!tracks.length && (
        <Empty title="No matching challenges">
          Try another search or track.
        </Empty>
      )}
    </section>
  );
}
export function About({
  data,
  full = false,
}: {
  data: PublicData;
  full?: boolean;
}) {
  return (
    <section className="section about-section" id="about">
      <div>
        <Label>01 // A SPACE FOR WHAT’S NEXT</Label>
        <h2>
          NOT JUST AN IDEA.
          <br />
          YOUR NEXT
          <br />
          <span className="gradient-text">BREAKTHROUGH.</span>
        </h2>
      </div>
      <div className="about-copy">
        <span className="mini-label">WELCOME TO TRIVORA</span>
        <p className="large-copy">{data.settings.about}</p>
        <p>
          For developers, designers, students, and the relentlessly curious. Go
          beyond the prototype. Create something that matters.
        </p>
        <div className="about-facts">
          <div>
            <strong>
              24<span>H</span>
            </strong>
            <small>ONE UNINTERRUPTED SPRINT</small>
          </div>
          <div>
            <strong>1–4</strong>
            <small>BUILDERS PER TEAM</small>
          </div>
          <div>
            <Globe size={29} />
            <small>NATIONAL LEVEL</small>
          </div>
        </div>
        {!full && (
          <Link className="text-link" href="/about">
            The TRIVORA experience <ArrowUpRight size={17} />
          </Link>
        )}
      </div>
    </section>
  );
}
export function Why() {
  return (
    <section className="section why-section">
      <Label>02 // MORE THAN A HACKATHON</Label>
      <div className="section-heading">
        <h2>
          COME WITH CURIOSITY.
          <br />
          <span className="dim">LEAVE WITH POSSIBILITY.</span>
        </h2>
        <p>
          A space to experiment, connect,
          <br />
          and discover what you’re capable of.
        </p>
      </div>
      <div className="why-grid">
        {[
          ["BUILD", "Create meaningful working solutions.", Code2],
          ["INTELLIGENCE", "Go beyond the basic chatbot.", Cpu],
          ["SCALE", "Engineer for real-world demand.", Cloud],
          ["IMPACT", "Solve a problem worth solving.", Zap],
          ["PRESENT", "Give your ideas a global mindset.", MoveUpRight],
          ["CONNECT", "Find your people. Build together.", Network],
        ].map(([title, desc, Icon]) => {
          const I = Icon as typeof Cpu;
          return (
            <div key={String(title)}>
              <I size={23} strokeWidth={1.4} />
              <h3>{String(title)}</h3>
              <p>{String(desc)}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
export function Theme() {
  const [active, setActive] = useState(0);
  const steps = [
    "IDEA",
    "GENERATIVE AI",
    "INTELLIGENT SYSTEM",
    "CLOUD",
    "SCALE",
    "IMPACT",
  ];
  return (
    <section className="section theme-section">
      <div>
        <Label>03 // THE INTERSECTION</Label>
        <h2>
          WHERE INTELLIGENCE
          <br />
          MEETS <span className="gradient-text">SCALE.</span>
        </h2>
        <p>
          Generative AI gives your idea intelligence.
          <br />
          Cloud gives it room to change the world.
        </p>
        <span className="theme-equation">
          <Cpu size={30} /> <b>GEN AI</b>
          <span>×</span>
          <Cloud size={33} />
          <b>CLOUD</b>
        </span>
      </div>
      <div className="system-flow">
        <span className="mini-label">FROM POSSIBILITY TO REALITY</span>
        {steps.map((s, i) => (
          <button
            className={active === i ? "active" : ""}
            key={s}
            onClick={() => setActive(i)}
          >
            <span>{String(i + 1).padStart(2, "0")}</span>
            {s}
            <ArrowUpRight size={16} />
          </button>
        ))}
        <p>
          {
            [
              "Everything begins with a question worth asking.",
              "Add reasoning, creation, and intelligent assistance.",
              "Connect models, data, and a useful product experience.",
              "Deploy reliable infrastructure for your system.",
              "Adapt to changing demand and real-world constraints.",
              "Measure the difference your solution makes.",
            ][active]
          }
        </p>
      </div>
    </section>
  );
}
export function Journey({ data }: { data: PublicData }) {
  const [active, setActive] = useState(2);
  const configured = data.content.filter((x) => x.kind === "journey");
  const items = configured.length
    ? configured.map((x) => [
        String(x.data.time),
        x.title,
        String(x.data.description),
      ])
    : defaultJourney;
  return (
    <section className="section journey-section" id="journey">
      <div className="section-heading">
        <div>
          <Label>05 // THE 24-HOUR JOURNEY</Label>
          <h2>
            ONE DAY.
            <br />
            <span className="dim">A DIFFERENT TOMORROW.</span>
          </h2>
        </div>
        <Link href="/timeline" className="text-link">
          View event timeline <ArrowUpRight size={17} />
        </Link>
      </div>
      <div className="journey-track">
        {items.map(([time, title], i) => (
          <button
            className={i === active ? "active" : ""}
            key={i}
            onClick={() => setActive(i)}
          >
            <span className="journey-time">{time}</span>
            <span className="journey-node">
              {i === active ? <Zap size={15} /> : <span />}
            </span>
            <strong>{title}</strong>
          </button>
        ))}
      </div>
      <div className="journey-description">
        <span className="mini-label">
          PHASE {String(active + 1).padStart(2, "0")}
        </span>
        <p>{items[active]?.[2]}</p>
        <span>MAKE EVERY HOUR COUNT ↗</span>
      </div>
    </section>
  );
}
export function Rewards({ data }: { data: PublicData }) {
  const configured = data.content.filter((x) => x.kind === "rewards");
  const items = configured.length
    ? configured.slice(0, 3)
    : ["Grand Winner", "First Runner-Up", "Second Runner-Up"].map((title) => ({
        title,
        data: { description: "Rewards to be announced", amount: "" },
      }));
  return (
    <section className="section rewards-section">
      <div className="section-heading">
        <div>
          <Label>06 // RECOGNITION THAT MATTERS</Label>
          <h2>
            BUILD FOR IMPACT.
            <br />
            <span className="gradient-text">GET RECOGNIZED.</span>
          </h2>
        </div>
        <p>
          For the ideas that stand out.
          <br />
          And the people who bring them to life.
        </p>
      </div>
      <div className="reward-grid">
        {items.map((r, i) => (
          <div className={"reward-card " + (i === 0 ? "winner" : "")} key={i}>
            <span className="mini-label">
              {i === 0 ? "THE HIGHEST HONOR" : "EXCELLENCE, RECOGNIZED"}
            </span>
            <Trophy size={48} strokeWidth={1} />
            <h3>{r.title}</h3>
            <p>
              {String(
                r.data.amount || r.data.description || "Details coming soon",
              )}
            </p>
            <span className="reward-rank">0{i + 1}</span>
          </div>
        ))}
      </div>
      <div className="special-awards">
        <span className="mini-label">SPECIAL RECOGNITION</span>
        {(configured.length
          ? configured.slice(3).map((r) => r.title)
          : [
              "AI Innovation",
              "Cloud Solution",
              "Social Impact",
              "Technical Implementation",
              "UI/UX",
              "People’s Choice",
            ]
        ).map((x) => (
          <span key={x}>✧ {x}</span>
        ))}
      </div>
    </section>
  );
}
export function People({
  data,
  type,
}: {
  data: PublicData;
  type: "mentors" | "judges";
}) {
  const list = data.people.filter((p) => p.type === type);
  return (
    <section className="section">
      <Label>
        {type === "mentors"
          ? "07 // GUIDANCE THAT GOES FURTHER"
          : "08 // THE EVALUATORS"}
      </Label>
      <div className="section-heading">
        <h2>
          {type === "mentors"
            ? "BIG IDEAS. EXPERT GUIDANCE."
            : "GREAT WORK. EXPERT EYES."}
        </h2>
        <p>
          {type === "mentors"
            ? "A little direction. A new perspective. A breakthrough."
            : "Meet the minds behind the evaluation."}
        </p>
      </div>
      {!list.length ? (
        <div className="people-placeholder">
          <div className="placeholder-orbit">
            <Network size={44} strokeWidth={1} />
          </div>
          <div>
            <span className="mini-label">THE LINEUP IS TAKING SHAPE</span>
            <h3>
              {type === "mentors"
                ? "Your next perspective is coming."
                : "An exceptional panel. Coming soon."}
            </h3>
            <p>
              Our {type === "mentors" ? "mentor" : "jury"} lineup will be
              announced here. Stay curious.
            </p>
          </div>
          <span className="pill">ANNOUNCING SOON</span>
        </div>
      ) : (
        <div className="challenge-grid">
          {list.map((p) => (
            <div className="panel person-card" key={p.id}>
              {typeof p.data.photo === "string" &&
              p.data.photo.startsWith("https://") ? (
                <img
                  src={p.data.photo}
                  alt={p.name}
                  width="100"
                  height="100"
                  loading="lazy"
                />
              ) : (
                <div className="avatar">{p.name.slice(0, 1)}</div>
              )}
              <h3>{p.name}</h3>
              <span>
                {String(p.data.role || "")} · {String(p.data.company || "")}
              </span>
              <p>{String(p.data.bio || "")}</p>
              <span className="pill">{String(p.data.expertise || "")}</span>
              {safeUrl(p.data.linkedin) && (
                <a
                  className="text-link"
                  href={safeUrl(p.data.linkedin)}
                  target="_blank"
                  rel="noreferrer"
                  style={{ marginTop: 15 }}
                >
                  LinkedIn ↗
                </a>
              )}
              {type === "mentors" && (
                <Button href="/dashboard/mentors" secondary>
                  Book a session
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
export function Sponsors({ data }: { data: PublicData }) {
  const list = data.content.filter((c) => c.kind === "sponsors");
  return (
    <section className="section sponsors-section">
      <Label>09 // BUILDING THE ECOSYSTEM</Label>
      <h2>BETTER, TOGETHER.</h2>
      <p>Enabling the next generation of intelligent ideas.</p>
      <div className="sponsor-grid">
        {list.length
          ? list.map((s) => (
              <div key={s.id}>
                <span className="mini-label">{String(s.data.category)}</span>
                {safeUrl(s.data.logo) && (
                  <img
                    src={safeUrl(s.data.logo)}
                    alt={s.title}
                    width="130"
                    height="55"
                    loading="lazy"
                    style={{
                      objectFit: "contain",
                      display: "block",
                      margin: "18px auto",
                    }}
                  />
                )}
                <h3>{s.title}</h3>
                {safeUrl(s.data.website) && (
                  <a
                    className="text-link"
                    href={safeUrl(s.data.website)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Visit partner ↗
                  </a>
                )}
              </div>
            ))
          : [
              "TITLE PARTNER",
              "POWERED BY",
              "TECHNOLOGY PARTNER",
              "COMMUNITY PARTNER",
              "MEDIA PARTNER",
            ].map((s) => (
              <div key={s}>
                <span className="mini-label">{s}</span>
                <span className="sponsor-soon">
                  To be announced <PlusIcon />
                </span>
              </div>
            ))}
      </div>
    </section>
  );
}
function PlusIcon() {
  return <span>+</span>;
}
export function FinalCTA({
  settings = eventDefaults,
}: { settings?: typeof eventDefaults } = {}) {
  return (
    <section className="final-cta">
      <div className="cta-orbit" />
      <Label>YOUR NEXT CHAPTER STARTS HERE</Label>
      <h2>
        THE FUTURE WON’T
        <br />
        <span>BUILD ITSELF.</span>
      </h2>
      <p>Bring your curiosity. Find your team. Make your mark.</p>
      <Button href="/register">Be part of TRIVORA</Button>
      <span className="mini-label">
        {formatEventDates(settings.start, settings.end)} &nbsp; / &nbsp;
        GENERATIVE AI × CLOUD
      </span>
    </section>
  );
}
export function Home({ data }: { data: PublicData }) {
  return (
    <>
      <section className="hero">
        <div className="hero-topline">
          <span>
            <span className="status-dot" /> HACKHERE PRESENTS
          </span>
          <span>INDEPENDENT MINDS. SHARED POSSIBILITIES.</span>
          <span>EDITION 01 / 2026</span>
        </div>
        <div className="hero-main">
          <div className="hero-copy">
            <div className="event-label">
              <span className="tiny-star">✳</span> NATIONAL-LEVEL 24-HOUR
              INNOVATION HACKATHON
            </div>
            <h1 aria-label="TRIVORA 2026">
              <Wordmark />
              <span className="year">
                {new Date(data.settings.start).getFullYear()}
              </span>
            </h1>
            <h2>
              {data.settings.tagline.split(". ").map((line, i) => (
                <span key={i}>
                  {line}
                  {i === 0 ? "." : ""}
                  <br />
                </span>
              ))}
            </h2>
            <p>{data.settings.heroDescription}</p>
            <div className="hero-buttons">
              <Button href="#about">Explore TRIVORA</Button>
              <Button href="/register" secondary>
                Register
              </Button>
            </div>
            <div className="hero-date">
              <span className="date-mark">▦</span>
              <span>
                {formatEventDates(data.settings.start, data.settings.end)}
              </span>
              <i />
              <span>24 HOURS. NO LIMITS.</span>
            </div>
          </div>
          <Core />
        </div>
        <div className="hero-bottom">
          <Countdown date={data.settings.start} />
          <Link href="#about" className="scroll-link">
            <span>
              SCROLL TO
              <br />
              DISCOVER
            </span>
            <ArrowDown size={20} />
          </Link>
          <span className="hero-system">
            IDEATE. INNOVATE. ITERATE.
            <br />
            <span>THE NEXT CHAPTER IS YOURS.</span>
          </span>
        </div>
      </section>
      <div className="theme-marquee">
        <span>GENERATIVE AI</span>
        <span className="marquee-star">✳</span>
        <span>CLOUD COMPUTING</span>
        <span className="marquee-star">✳</span>
        <span>HUMAN INGENUITY</span>
        <span className="marquee-star">✳</span>
        <span>LIMITLESS POSSIBILITY</span>
        <span className="marquee-star">✳</span>
      </div>
      <About data={data} />
      <Why />
      <Theme />
      <ChallengeArena data={data} />
      <Journey data={data} />
      <EventMilestones data={data} />
      <Rewards data={data} />
      <People data={data} type="mentors" />
      <People data={data} type="judges" />
      <Sponsors data={data} />
      <section className="section showcase-preview">
        <Label>10 // BUILT AT TRIVORA</Label>
        <div className="section-heading">
          <h2>
            IDEAS INTO <span className="dim">EXISTENCE.</span>
          </h2>
          <Link className="text-link" href="/showcase">
            Explore project showcase <ArrowUpRight size={17} />
          </Link>
        </div>
        {data.projects?.length ? (
          <div className="challenge-grid">
            {data.projects.map((p) => (
              <Link
                className="challenge-card"
                key={p.id}
                href={"/showcase/" + p.id}
              >
                <span className="mini-label">{p.team.name}</span>
                <h3 style={{ marginTop: 22 }}>{p.name}</h3>
                <p>{p.description}</p>
                <span className="text-link">Explore project ↗</span>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="The next big thing could be yours.">
            The showcase opens as projects are published. This is where ambition
            becomes something you can experience.
          </Empty>
        )}
      </section>
      <section className="section faq-section">
        <div>
          <Label>11 // GOOD QUESTIONS</Label>
          <h2>
            CURIOUS?
            <br />
            <span className="dim">GOOD.</span>
          </h2>
          <p>
            A few things you might
            <br />
            be wondering about.
          </p>
          <Link className="text-link" href="/faq">
            All your questions <ArrowUpRight size={17} />
          </Link>
        </div>
        <FAQList
          items={data.content.filter((c) => c.kind === "faq").slice(0, 6)}
        />
      </section>
      <FinalCTA settings={data.settings} />
    </>
  );
}

function formatEventDates(start: string, end: string) {
  const a = new Date(new Date(start).getTime() + 19800000),
    b = new Date(new Date(end).getTime() + 19800000);
  const months = [
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER",
  ];
  const label = (d: Date) =>
    `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCFullYear() === b.getUTCFullYear()
    ? `${a.getUTCDate()}–${label(b)}`
    : `${label(a)} – ${label(b)}`;
}

function EventMilestones({ data }: { data: PublicData }) {
  const milestones = data.content.filter(
    (c) =>
      c.kind === "timeline" &&
      [
        "Registration Opens",
        "Hackathon Begins",
        "Submission Deadline",
        "Results",
      ].includes(c.title),
  );
  if (!milestones.length) return null;
  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <Label>05B // MARK YOUR CALENDAR</Label>
          <h2>THE ROAD TO TRIVORA.</h2>
        </div>
        <Link className="text-link" href="/timeline">
          Complete event timeline ↗
        </Link>
      </div>
      <div className="milestone-grid">
        {milestones.map((m, i) => (
          <div className="panel" key={m.id}>
            <span className="mini-label">PHASE 0{i + 1}</span>
            <h3 style={{ fontSize: 16, marginTop: 20 }}>{m.title}</h3>
            <p style={{ margin: 0, fontSize: 11 }}>
              {m.data.date
                ? new Date(String(m.data.date)).toLocaleDateString("en-GB", {
                    timeZone: "Asia/Kolkata",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })
                : "Coming soon"}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
