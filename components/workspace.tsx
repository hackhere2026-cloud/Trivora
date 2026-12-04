"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Wordmark } from "./wordmark";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Flag,
  FileCode,
  MessagesSquare,
  Bell,
  BookOpen,
  Award,
  User,
  Settings,
  LogOut,
  ArrowUpRight,
  Check,
  ChevronRight,
  Plus,
  Calendar,
  Shield,
  ClipboardCheck,
  BarChart3,
  Layers,
  Search,
  Trophy,
} from "lucide-react";
import { api, Busy, Notice, Empty, Countdown, Label, Button } from "./ui";
import { PublicData } from "./public";
import { UploadField } from "./upload";
import {
  profileFields,
  fieldKey,
  submissionFields,
  criteria,
} from "@/lib/content";
import { eventState, submissionLocked, safeUrl } from "@/lib/rules";
/* Server APIs supply these JSON views. No browser storage is used for application records. */
type Row = Record<string, any>;
const participantNav = [
  ["Overview", "/dashboard", LayoutDashboard],
  ["My team", "/dashboard/team", Users],
  ["Challenge", "/dashboard/challenge", Flag],
  ["Submission", "/dashboard/submission", FileCode],
  ["Mentors", "/dashboard/mentors", MessagesSquare],
  ["Announcements", "/dashboard/announcements", Bell],
  ["Resources", "/dashboard/resources", BookOpen],
  ["Certificate", "/dashboard/certificate", Award],
  ["Profile", "/profile", User],
] as const;
const adminNames = [
  "Overview",
  "Participants",
  "Teams",
  "Challenges",
  "Submissions",
  "Mentors",
  "Mentor Sessions",
  "Judges",
  "Evaluations",
  "Sponsors",
  "Announcements",
  "Timeline",
  "Journey",
  "Rewards",
  "Certificates",
  "Showcase",
  "FAQ",
  "Resources",
  "Settings",
  "Audit Logs",
];
export function Workspace({ path, data }: { path: string; data: PublicData }) {
  const router = useRouter();
  const [state, setState] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const admin = path.startsWith("/admin"),
    judge = path.startsWith("/judge");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const load = useCallback(async () => {
    try {
      setState(await api("dashboard"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  async function act(
    endpoint: string,
    payload: unknown,
    success = "Saved successfully.",
  ) {
    setPending(true);
    setMessage("");
    try {
      await api(endpoint, payload);
      setMessage(success);
      await load();
      return true;
    } catch (e) {
      setMessage("Error: " + (e as Error).message);
      return false;
    } finally {
      setPending(false);
    }
  }
  if (!state)
    return (
      <main id="main">
        {error ? (
          <section className="section">
            <Notice message={error} error />
            <Button href="/login">Sign in</Button>
            <button
              className="small-button"
              onClick={load}
              style={{ marginLeft: 15 }}
            >
              Try again
            </button>
          </section>
        ) : (
          <Busy />
        )}
      </main>
    );
  if (
    (admin && !["ADMIN", "ORGANIZER"].includes(state.user.role)) ||
    (judge && !["JUDGE", "ADMIN"].includes(state.user.role))
  )
    return (
      <main id="main" className="empty-page">
        <Label>403 / RESTRICTED WORKSPACE</Label>
        <h1>This space needs a different pass.</h1>
        <p>Your account does not have access to this portal.</p>
        <Button href="/dashboard">Your dashboard</Button>
      </main>
    );
  const nav = admin
    ? adminNames.map(
        (x, i) =>
          [
            x,
            i === 0
              ? "/admin"
              : "/admin/" + x.toLowerCase().replaceAll(" ", "-"),
            i === 0 ? LayoutDashboard : Layers,
          ] as const,
      )
    : judge
      ? ([
          ["Overview", "/judge", LayoutDashboard],
          ["Assigned projects", "/judge/submissions", FileCode],
          ["Profile", "/profile", User],
        ] as const)
      : participantNav;
  const title = admin
    ? adminNames.find(
        (x) => "/admin/" + x.toLowerCase().replaceAll(" ", "-") === path,
      ) || "Overview"
    : judge
      ? "Judge workspace"
      : path === "/profile"
        ? "Your profile"
        : participantNav.find((x) => x[1] === path)?.[0] || "Overview";
  return (
    <main id="main" className="workspace">
      <aside className="sidebar">
        <span className="mini-label">
          {admin
            ? "EVENT CONTROL"
            : judge
              ? "EVALUATION PORTAL"
              : "BUILDER WORKSPACE"}
        </span>
        <nav aria-label="Workspace navigation">
          {nav.map(([label, href, Icon]) => (
            <Link
              href={href}
              className={path === href ? "active" : ""}
              key={href}
            >
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>
            {state.user.name}
            <br />
            {state.user.role}
          </p>
          {!admin && ["ADMIN", "ORGANIZER"].includes(state.user.role) && (
            <Link className="text-link" href="/admin">
              Admin portal ↗
            </Link>
          )}
          <button
            onClick={async () => {
              await api("auth/logout", {});
              router.push("/login");
              router.refresh();
            }}
          >
            <LogOut size={12} /> &nbsp; Sign out
          </button>
        </div>
      </aside>
      <div className="workspace-main">
        <div className="workspace-title">
          <div>
            <Label>
              TRIVORA 2026 /{" "}
              {admin ? "CONTROL CENTER" : judge ? "EVALUATION" : "YOUR JOURNEY"}
            </Label>
            <h1>
              {path === "/dashboard"
                ? `Welcome, ${state.user.name.split(" ")[0]}.`
                : title}
            </h1>
            <p>
              {path === "/dashboard"
                ? "Your ideas have a home. Let’s build something extraordinary."
                : admin
                  ? "Manage the event, its people, and what comes next."
                  : "Everything you need for your next breakthrough."}
            </p>
          </div>
          <span className="pill">
            <span className="status-dot" />
            {eventState(state.settings)}
          </span>
        </div>
        <Notice message={message} error={message.startsWith("Error:")} />
        {admin ? (
          <AdminPanel path={path} />
        ) : judge ? (
          <JudgePanel path={path} />
        ) : (
          <Participant
            path={path}
            data={data}
            state={state}
            act={act}
            pending={pending}
          />
        )}
      </div>
    </main>
  );
}
type ParticipantProps = {
  path: string;
  data: PublicData;
  state: Row;
  act: (
    endpoint: string,
    payload: unknown,
    message?: string,
  ) => Promise<boolean>;
  pending: boolean;
};
function Participant({ path, data, state, act, pending }: ParticipantProps) {
  const { user, team } = state;
  const leader = team?.leaderId === user.id;
  const p = path.split("/")[2] || "overview";
  if (path === "/profile")
    return <Profile user={user} act={act} pending={pending} />;
  if (p === "team") return <Team state={state} act={act} pending={pending} />;
  if (p === "challenge")
    return (
      <div>
        <Notice
          message={
            team
              ? "Only your team leader can update the challenge."
              : "Create or join a team before selecting your challenge."
          }
        />
        <div className="selection-grid">
          {data.challenges.map((c) => (
            <div
              className={
                "select-card " + (team?.challengeId === c.id ? "active" : "")
              }
              key={c.id}
            >
              <span>
                {c.category} / {c.difficulty}
              </span>
              <h3>{c.name}</h3>
              <p>{c.subtitle}</p>
              <div className="action-row">
                <Link className="text-link" href={"/challenges/" + c.id}>
                  Read challenge ↗
                </Link>
                <button
                  disabled={pending || !leader}
                  className="small-button"
                  onClick={() =>
                    act(
                      "team/challenge",
                      { challengeId: c.id },
                      "Challenge selected.",
                    )
                  }
                >
                  {team?.challengeId === c.id
                    ? "✓ Selected"
                    : "Select challenge"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  if (p === "submission")
    return (
      <Submission
        team={team}
        leader={leader}
        settings={state.settings}
        act={act}
        pending={pending}
      />
    );
  if (p === "mentors")
    return (
      <MentorBookings bookings={state.bookings} act={act} pending={pending} />
    );
  if (p === "announcements")
    return (
      <div className="panel">
        <Announcements items={state.announcements} />
      </div>
    );
  if (p === "resources") {
    const items = data.content.filter((x) => x.kind === "resources");
    return items.length ? (
      <div className="selection-grid">
        {items.map((r) => (
          <div className="panel" key={r.id}>
            <h3>{r.title}</h3>
            <p>{String(r.data.description || "")}</p>
            {safeUrl(r.data.url) && (
              <a
                className="text-link"
                target="_blank"
                rel="noreferrer"
                href={safeUrl(r.data.url)}
              >
                Open resource ↗
              </a>
            )}
          </div>
        ))}
      </div>
    ) : (
      <Empty title="Your toolkit is on its way.">
        Official guides, technical references, and event resources will appear
        here.
      </Empty>
    );
  }
  if (p === "certificate")
    return state.certificates.length ? (
      <div>
        {state.certificates.map((c: Row) => (
          <div className="panel" key={c.id} style={{ marginBottom: 20 }}>
            <h3>{c.type} certificate</h3>
            <p>
              {c.id} ·{" "}
              {c.revoked
                ? "Revoked"
                : "Issued " + new Date(c.createdAt).toLocaleDateString()}
            </p>
            <Button href={"/verify/" + c.id} secondary>
              View & download
            </Button>
          </div>
        ))}
      </div>
    ) : (
      <Empty title="A milestone worth keeping.">
        Your certificates will appear here once issued by the organizers.
      </Empty>
    );
  return (
    <>
      <Countdown date={state.settings.start} />
      <div className="dashboard-stats">
        {[
          [
            "Registration",
            user.registered ? "Confirmed" : "In progress",
            "Complete your builder profile",
          ],
          [
            "Team",
            team ? team.members.length + " / 4" : "Not joined",
            team?.name || "Find your fellow builders",
          ],
          [
            "Challenge",
            team?.challenge
              ? team.challenge.name.replace("PROJECT ", "")
              : "Not selected",
            "Choose your frontier",
          ],
          [
            "Submission",
            team?.submission?.status || "Not started",
            "Bring your idea to life",
          ],
        ].map(([label, value, note]) => (
          <div className="stat-card" key={label}>
            <span>{label}</span>
            <strong style={{ fontSize: 22 }}>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      {!user.registered && (
        <RegistrationReview state={state} act={act} pending={pending} />
      )}
      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-heading">
            <h3>Your launch checklist</h3>
            <span className="pill">LET’S GET READY</span>
          </div>
          <div className="checklist">
            {[
              ["Create your account", true, "/profile"],
              [
                "Complete your profile",
                !!user.profile?.college_organization,
                "/profile",
              ],
              ["Create or join a team", !!team, "/dashboard/team"],
              [
                "Select your challenge",
                !!team?.challengeId,
                "/dashboard/challenge",
              ],
              [
                "Submit your project",
                !!team?.submission && team.submission.status !== "DRAFT",
                "/dashboard/submission",
              ],
            ].map(([label, done, href], i) => (
              <Link href={String(href)} key={i}>
                <span className={"check-circle " + (done ? "done" : "")}>
                  {done ? <Check size={11} /> : i + 1}
                </span>
                {String(label)}
                <ChevronRight size={15} />
              </Link>
            ))}
          </div>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>From event control</h3>
            <Link href="/dashboard/announcements">View all ↗</Link>
          </div>
          <Announcements items={state.announcements.slice(0, 2)} />
        </div>
      </div>
      <div className="panel" style={{ marginTop: 24 }}>
        <div className="panel-heading">
          <h3>Upcoming mentor sessions</h3>
          <Link href="/dashboard/mentors">Find a mentor ↗</Link>
        </div>
        {state.bookings.filter((b: Row) => new Date(b.slot.start) > new Date())
          .length ? (
          state.bookings
            .filter((b: Row) => new Date(b.slot.start) > new Date())
            .map((b: Row) => (
              <p key={b.id}>
                {b.slot.mentor.name} · {new Date(b.slot.start).toLocaleString()}
              </p>
            ))
        ) : (
          <p>
            No sessions booked yet. A fresh perspective could be your next
            breakthrough.
          </p>
        )}
      </div>
    </>
  );
}
function RegistrationReview({
  state,
  act,
  pending,
}: Pick<ParticipantProps, "state" | "act" | "pending">) {
  const [review, setReview] = useState(false);
  return (
    <div className="panel" style={{ marginBottom: 24 }}>
      <div className="registration-steps">
        {["Account", "Profile", "Team", "Challenge", "Review", "Confirm"].map(
          (s, i) => (
            <span
              key={s}
              className={
                i === 0 ||
                (i === 1 && state.user.profile?.college_organization) ||
                (i === 2 && state.team) ||
                (i === 3 && state.team?.challengeId) ||
                (review && i === 4)
                  ? "active"
                  : ""
              }
            >
              {i + 1}. {s}
            </span>
          ),
        )}
      </div>
      {review ? (
        <>
          <h3>Ready to make it official?</h3>
          <p>
            {state.user.name} · {state.user.email}
            <br />
            Team: {state.team?.name || "Not selected"} ({state.team?.id || "—"})
            <br />
            Members:{" "}
            {state.team?.members.map((m: Row) => m.user.name).join(", ") || "—"}
            <br />
            Challenge: {state.team?.challenge?.name || "Not selected"}
          </p>
          <div className="action-row">
            <button
              disabled={pending}
              className="button primary"
              onClick={() =>
                act(
                  "registration/confirm",
                  {},
                  "Registration successful. Your team and challenge are confirmed.",
                )
              }
            >
              Confirm registration <Check size={15} />
            </button>
            <button className="small-button" onClick={() => setReview(false)}>
              Back
            </button>
          </div>
        </>
      ) : (
        <div className="panel-heading" style={{ margin: 0 }}>
          <div>
            <h3>Finish your registration</h3>
            <p style={{ margin: "8px 0 0", fontSize: 11 }}>
              Complete your profile, team, and challenge, then review your
              details.
            </p>
          </div>
          <button className="small-button" onClick={() => setReview(true)}>
            Review registration ↗
          </button>
        </div>
      )}
    </div>
  );
}
function Profile({
  user,
  act,
  pending,
}: {
  user: Row;
  act: ParticipantProps["act"];
  pending: boolean;
}) {
  return (
    <div className="panel">
      <h3>Your builder profile</h3>
      <p>Tell us a little about the mind behind the ideas.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget));
          const { name, ...profile } = d;
          act("profile", { name, profile }, "Profile updated.");
        }}
      >
        <div className="form-grid">
          <label className="field">
            <span>Full name *</span>
            <input name="name" required defaultValue={user.name} />
          </label>
          <label className="field">
            <span>Email address</span>
            <input value={user.email} readOnly />
          </label>
          {profileFields.map((label) => (
            <label className="field" key={label}>
              <span>
                {label}
                {[
                  "College / Organization",
                  "City",
                  "Country",
                  "Technical Skills",
                ].includes(label)
                  ? " *"
                  : ""}
              </span>
              <input
                name={fieldKey(label)}
                defaultValue={user.profile?.[fieldKey(label)] || ""}
                required={[
                  "College / Organization",
                  "City",
                  "Country",
                  "Technical Skills",
                ].includes(label)}
                maxLength={2000}
                type={
                  ["GitHub", "LinkedIn", "Portfolio"].includes(label)
                    ? "url"
                    : "text"
                }
              />
            </label>
          ))}
        </div>
        <button className="button primary" disabled={pending}>
          Save profile <Check size={16} />
        </button>
      </form>
      <div className="action-row">
        <span className="pill">
          {user.verified ? "EMAIL VERIFIED" : "EMAIL NOT VERIFIED"}
        </span>
        {!user.verified && (
          <button
            className="small-button"
            onClick={() => act("auth/resend", {}, "Verification email sent.")}
            disabled={pending}
          >
            Send verification email
          </button>
        )}
        <Link href="/dashboard" className="text-link">
          Back to registration ↗
        </Link>
        <button
          className="small-button"
          type="button"
          onClick={async () => {
            await api("auth/revoke-all", {});
            window.location.assign("/login");
          }}
        >
          Sign out of all devices
        </button>
      </div>
    </div>
  );
}
function Team({
  state,
  act,
  pending,
}: Pick<ParticipantProps, "state" | "act" | "pending">) {
  const { team, user } = state;
  const leader = team?.leaderId === user.id;
  return (
    <>
      {state.invitations.length > 0 && (
        <div className="panel" style={{ marginBottom: 24 }}>
          <h3>You’re invited.</h3>
          {state.invitations.map((i: Row) => (
            <div className="team-member" key={i.id}>
              <div>
                <strong>{i.team.name}</strong>
                <p>{i.teamId}</p>
              </div>
              <div className="action-row" style={{ marginTop: 0 }}>
                <button
                  className="small-button"
                  disabled={pending}
                  onClick={() =>
                    act(
                      "team/respond",
                      { id: i.id, accept: true },
                      "You joined the team.",
                    )
                  }
                >
                  Accept
                </button>
                <button
                  className="small-button"
                  disabled={pending}
                  onClick={() =>
                    act(
                      "team/respond",
                      { id: i.id, accept: false },
                      "Invitation declined.",
                    )
                  }
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {team ? (
        <>
          <div className="panel">
            <div className="panel-heading">
              <div>
                <span className="mini-label">YOUR TEAM / {team.id}</span>
                <h3 style={{ marginTop: 10, fontSize: 25 }}>{team.name}</h3>
              </div>
              <span className="pill">{team.members.length} / 4 BUILDERS</span>
            </div>
            {team.members.map((m: Row) => (
              <div className="team-member" key={m.id}>
                <span className="avatar">{m.user.name.slice(0, 1)}</span>
                <div>
                  <strong>{m.user.name}</strong>
                  <p>{m.user.email}</p>
                </div>
                {m.user.id === team.leaderId ? (
                  <span className="pill">TEAM LEADER</span>
                ) : leader ? (
                  <button
                    className="small-button danger"
                    onClick={() =>
                      act(
                        "team/remove",
                        { userId: m.user.id },
                        "Member removed.",
                      )
                    }
                    disabled={pending}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
            {leader ? (
              <>
                <form
                  className="action-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act(
                      "team/invite",
                      Object.fromEntries(new FormData(e.currentTarget)),
                      "Invitation created. Your teammate can accept it from their dashboard.",
                    );
                  }}
                >
                  <label className="field">
                    <span>Invite a builder by email</span>
                    <input
                      type="email"
                      name="email"
                      required
                      placeholder="teammate@example.com"
                    />
                  </label>
                  <button
                    className="button secondary"
                    disabled={pending || team.members.length >= 4}
                  >
                    Send invitation <Plus size={16} />
                  </button>
                </form>
                <form
                  className="action-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act(
                      "team/rename",
                      Object.fromEntries(new FormData(e.currentTarget)),
                      "Team name updated.",
                    );
                  }}
                >
                  <label className="field">
                    <span>Team name</span>
                    <input
                      name="name"
                      required
                      maxLength={200}
                      defaultValue={team.name}
                    />
                  </label>
                  <button className="small-button" disabled={pending}>
                    Rename team
                  </button>
                </form>
              </>
            ) : (
              <button
                style={{ marginTop: 20 }}
                className="small-button danger"
                onClick={() => act("team/leave", {}, "You left the team.")}
                disabled={pending}
              >
                Leave team
              </button>
            )}
          </div>
          <div className="action-row">
            <Button href="/dashboard/challenge">Choose your challenge</Button>
          </div>
        </>
      ) : (
        <div className="dashboard-grid">
          <div className="panel">
            <h3>Start something together.</h3>
            <p>Create a team for 1–4 builders. You’ll be the team leader.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  "team/create",
                  Object.fromEntries(new FormData(e.currentTarget)),
                  "Your team has been created.",
                );
              }}
            >
              <label className="field">
                <span>Team name</span>
                <input
                  name="name"
                  placeholder="A name worth remembering"
                  required
                  maxLength={200}
                />
              </label>
              <button className="button primary" disabled={pending}>
                Create team <Plus size={16} />
              </button>
            </form>
          </div>
          <div className="panel">
            <h3>Joining your people?</h3>
            <p>
              Ask your team leader to invite <strong>{user.email}</strong>. Your
              invitation will appear here, ready to accept.
            </p>
            <span className="pill">1 TEAM. UP TO 4 BUILDERS.</span>
          </div>
        </div>
      )}
    </>
  );
}
function Submission({
  team,
  leader,
  settings,
  act,
  pending,
}: {
  team: Row | null;
  leader: boolean;
  settings: Row;
  act: ParticipantProps["act"];
  pending: boolean;
}) {
  const [saved, setSaved] = useState(false);
  if (!team)
    return (
      <Empty title="First, find your team.">
        Create or join a team to start your project submission.{" "}
        <Link href="/dashboard/team">Go to My team ↗</Link>
      </Empty>
    );
  const locked =
    submissionLocked(settings) ||
    (!!team.submission &&
      !["DRAFT", "SUBMITTED"].includes(team.submission.status));
  return (
    <>
      <Notice
        message={
          locked
            ? "Submissions are locked. Contact the organizers if you need assistance."
            : !leader
              ? "Your team leader manages the submission. You can review it here."
              : "Save drafts as you build. Submit your complete project before the deadline."
        }
      />
      <form
        className="panel submission-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const native = e.nativeEvent as SubmitEvent;
          const submit =
            (native.submitter as HTMLButtonElement)?.value === "submit";
          const values = Object.fromEntries(new FormData(e.currentTarget));
          if (
            await act(
              "submission",
              { data: values, submit },
              submit ? "Project submitted successfully." : "Draft saved.",
            )
          )
            setSaved(true);
        }}
      >
        <div className="panel-heading">
          <h3>Your project</h3>
          <span className="pill">
            {locked ? "LOCKED" : team.submission?.status || "DRAFT"}
          </span>
        </div>
        <p>
          Deadline: {new Date(settings.submissionDeadline).toLocaleString()}{" "}
          (your local time)
        </p>
        <div className="form-grid">
          {submissionFields.map((label, i) => {
            const key = fieldKey(label),
              url = i >= 10,
              large = i > 0 && i < 10;
            return (
              <label className="field" key={key}>
                <span>
                  {label}
                  {[0, 1, 2, 3, 6, 7, 8, 10].includes(i) ? " *" : ""}
                </span>
                {["presentation_pdf", "project_thumbnail"].includes(key) ? (
                  <UploadField
                    name={key}
                    initial={team.submission?.data?.[key] || ""}
                    disabled={!leader || locked}
                  />
                ) : large ? (
                  <textarea
                    name={key}
                    defaultValue={team.submission?.data?.[key] || ""}
                    readOnly={!leader || locked}
                    maxLength={15000}
                  />
                ) : (
                  <input
                    name={key}
                    type={url ? "url" : "text"}
                    placeholder={url ? "https://…" : ""}
                    defaultValue={team.submission?.data?.[key] || ""}
                    readOnly={!leader || locked}
                    maxLength={15000}
                  />
                )}
                {url && (
                  <small>
                    Share an accessible HTTPS link
                    {label === "Presentation PDF" ? " to your PDF" : ""}.
                  </small>
                )}
              </label>
            );
          })}
        </div>
        <div className="submission-bar">
          <span>
            {saved
              ? "Changes saved to your workspace."
              : "* Required for final submission."}
          </span>
          <div>
            <button
              name="action"
              value="draft"
              className="button secondary"
              disabled={pending || !leader || locked}
            >
              Save draft
            </button>
            <button
              name="action"
              value="submit"
              className="button primary"
              disabled={pending || !leader || locked}
            >
              Submit project <ArrowUpRight size={14} />
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
function Announcements({ items }: { items: Row[] }) {
  return items.length ? (
    <>
      {items.map((a) => (
        <article className="announcement" key={a.id}>
          <span className="mini-label">
            {a.data.priority || "GENERAL"} /{" "}
            {new Date(a.createdAt).toLocaleDateString()}
          </span>
          <h3>{a.title}</h3>
          <p>{a.data.message}</p>
        </article>
      ))}
    </>
  ) : (
    <Empty title="You’re all caught up.">
      Event updates will be published here.
    </Empty>
  );
}
function MentorBookings({
  bookings,
  act,
  pending,
}: {
  bookings: Row[];
  act: ParticipantProps["act"];
  pending: boolean;
}) {
  const [slots, setSlots] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(
    () =>
      api("mentors/slots")
        .then(setSlots)
        .catch((e) => setError(e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load, bookings]);
  return (
    <>
      <Notice message={error} error />
      <h3>Available sessions</h3>
      {slots.length ? (
        <div className="selection-grid">
          {slots.map((s) => (
            <div className="panel" key={s.id}>
              <span className="mini-label">{s.mentor.data.expertise}</span>
              <h3>{s.mentor.name}</h3>
              <p>
                {new Date(s.start).toLocaleString()}
                <br />
                {Math.round(
                  (new Date(s.end).getTime() - new Date(s.start).getTime()) /
                    60000,
                )}{" "}
                minutes
              </p>
              <button
                className="button secondary"
                disabled={pending || !!s.booking}
                onClick={async () => {
                  await act(
                    "mentors/book",
                    { slotId: s.id },
                    "Your mentor session is booked.",
                  );
                  load();
                }}
              >
                {s.booking ? "Booked" : "Book session"} <Calendar size={15} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="A fresh perspective is on its way.">
          Mentoring slots will appear when the organizers publish availability.
        </Empty>
      )}
      <h3 style={{ marginTop: 35 }}>Your sessions</h3>
      {bookings.length ? (
        bookings.map((b) => (
          <div className="team-member" key={b.id}>
            <div>
              <strong>{b.slot.mentor.name}</strong>
              <p>
                {new Date(b.slot.start).toLocaleString()} ·{" "}
                {new Date(b.slot.start) < new Date()
                  ? "Past session"
                  : "Upcoming"}
              </p>
            </div>
            {new Date(b.slot.start) > new Date() && (
              <button
                className="small-button"
                disabled={pending}
                onClick={() =>
                  act("mentors/cancel", { id: b.id }, "Session cancelled.")
                }
              >
                Cancel session
              </button>
            )}
          </div>
        ))
      ) : (
        <p>No sessions booked yet.</p>
      )}
    </>
  );
}
const contentTemplates: Record<string, Row> = {
  sponsors: {
    category: "TECHNOLOGY PARTNER",
    logo: "",
    website: "",
    description: "",
  },
  rewards: {
    description: "",
    amount: "",
    perks: "",
    sponsor: "",
    icon: "trophy",
  },
  announcements: {
    message: "",
    priority: "NORMAL",
    audience: "ALL",
    publishedDate: "",
    expiry: "",
  },
  timeline: { date: "", description: "" },
  journey: { time: "", description: "" },
  faq: { answer: "" },
  resources: { description: "", url: "" },
};
function AdminPanel({ path }: { path: string }) {
  const kind = path.split("/")[2] || "overview";
  const [result, setResult] = useState<Row | null>(null);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [options, setOptions] = useState<Row>({});
  const load = useCallback(async () => {
    try {
      setResult(await api(`admin/${kind}?page=${page}`));
    } catch (e) {
      setMessage("Error: " + (e as Error).message);
    }
  }, [kind, page]);
  useEffect(() => {
    setResult(null);
    setEditing(null);
    setMessage("");
    load();
  }, [load]);
  useEffect(() => {
    if (kind === "mentor-sessions")
      api("admin/mentors")
        .then((d) => setOptions(d))
        .catch(() => {});
  }, [kind]);
  async function save(payload: Row, endpoint = kind) {
    setBusy(true);
    setMessage("");
    try {
      await api("admin/" + endpoint, payload);
      setMessage("Saved. Changes are live and recorded in the audit log.");
      setEditing(null);
      await load();
    } catch (e) {
      setMessage("Error: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!result)
    return (
      <>
        <Notice message={message} error={message.startsWith("Error:")} />
        <Busy />
      </>
    );
  if (kind === "overview")
    return (
      <>
        <div className="dashboard-stats">
          {Object.entries(result.stats).map(([label, value]) => (
            <div className="stat-card" key={label}>
              <span>{label}</span>
              <strong>{String(value)}</strong>
              <small>Live event data</small>
            </div>
          ))}
        </div>
        <div className="dashboard-grid">
          <div className="panel">
            <h3>Registrations · last 30 days</h3>
            {result.registrations.length ? (
              <div className="chart">
                {result.registrations.map((r: Row, i: number) => (
                  <div
                    key={i}
                    title={
                      new Date(r.date).toLocaleDateString() + ": " + r.count
                    }
                    className="chart-bar"
                    style={{
                      height:
                        Math.max(
                          5,
                          (Number(r.count) /
                            Math.max(
                              ...result.registrations.map((x: Row) =>
                                Number(x.count),
                              ),
                            )) *
                            100,
                        ) + "%",
                    }}
                  >
                    <span>{r.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="The story starts with one.">
                Registration activity will appear here.
              </Empty>
            )}
          </div>
          <div className="panel">
            <h3>Teams by challenge</h3>
            {result.challengeCounts.length ? (
              result.challengeCounts.map((r: Row) => (
                <div className="bar-row" key={r.challengeId || "none"}>
                  <span>{r.challengeId || "Unselected"}</span>
                  <i
                    style={{
                      width:
                        Math.min(
                          100,
                          (r._count / Math.max(1, result.stats.Teams)) * 100,
                        ) + "%",
                    }}
                  />
                  <span>{r._count}</span>
                </div>
              ))
            ) : (
              <p>No teams have registered yet.</p>
            )}
            <h3 style={{ marginTop: 30 }}>Submission status</h3>
            {result.statusCounts.length ? (
              result.statusCounts.map((r: Row) => (
                <div className="bar-row" key={r.status}>
                  <span>{r.status}</span>
                  <i
                    style={{
                      width:
                        Math.min(
                          100,
                          (r._count /
                            Math.max(1, result.stats["Submitted projects"])) *
                            100,
                        ) + "%",
                    }}
                  />
                  <span>{r._count}</span>
                </div>
              ))
            ) : (
              <p>No projects submitted yet.</p>
            )}
          </div>
        </div>
        <div className="dashboard-grid" style={{ marginTop: 24 }}>
          {Object.entries(result.distributions || {}).map(([title, items]) => (
            <div className="panel" key={title}>
              <h3>{title}</h3>
              {(items as Row[]).length ? (
                (items as Row[]).map((r: Row) => (
                  <div className="bar-row" key={r.label}>
                    <span>{r.label}</span>
                    <i
                      style={{
                        width:
                          Math.max(
                            2,
                            (r.count /
                              Math.max(
                                ...(items as Row[]).map((x) => x.count),
                              )) *
                              100,
                          ) + "%",
                      }}
                    />
                    <span>{r.count}</span>
                  </div>
                ))
              ) : (
                <p>
                  Data will appear as participants complete their profiles and
                  submit projects.
                </p>
              )}
            </div>
          ))}
        </div>
      </>
    );
  if (kind === "settings")
    return (
      <>
        <Notice message={message} error={message.startsWith("Error:")} />
        <div className="panel">
          <h3>Event settings</h3>
          <p>
            Dates use an explicit timezone. Leave unconfirmed milestones blank.
            Registration is enabled only when its configured window opens.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = Object.fromEntries(new FormData(e.currentTarget));
              const d: Row = {
                ...result,
                ...fd,
                leaderboardEnabled: fd.leaderboardEnabled === "on",
                resultsReleased: fd.resultsReleased === "on",
              };
              try {
                d.socials = JSON.parse(String(fd.socials || "[]"));
                if (!Array.isArray(d.socials)) throw Error();
                save({ data: d });
              } catch {
                setMessage(
                  "Error: Social links must be a JSON array of label and url objects.",
                );
              }
            }}
          >
            <div className="form-grid">
              {Object.entries(result)
                .filter(([k, v]) => typeof v !== "boolean" && !Array.isArray(v))
                .map(([key, value]) => (
                  <label className="field" key={key}>
                    <span>{key.replace(/([A-Z])/g, " $1")}</span>
                    {["about", "heroDescription", "tagline"].includes(key) ? (
                      <textarea name={key} defaultValue={String(value)} />
                    ) : (
                      <input
                        name={key}
                        defaultValue={String(value)}
                        placeholder={
                          /Date|start|end|Open|Close|Deadline|Start/.test(key)
                            ? "2026-12-05T09:00:00+05:30"
                            : ""
                        }
                      />
                    )}
                  </label>
                ))}
            </div>
            <label className="field">
              <span>
                <input
                  style={{ width: "auto", minHeight: 0 }}
                  name="resultsReleased"
                  type="checkbox"
                  defaultChecked={result.resultsReleased}
                />{" "}
                Officially release results
              </span>
            </label>
            <label className="field">
              <span>
                <input
                  style={{ width: "auto", minHeight: 0 }}
                  name="leaderboardEnabled"
                  type="checkbox"
                  defaultChecked={result.leaderboardEnabled}
                />{" "}
                Enable public leaderboard (requires released results)
              </span>
            </label>
            <label className="field">
              <span>Social links (JSON array of label and url objects)</span>
              <textarea
                name="socials"
                defaultValue={JSON.stringify(result.socials || [], null, 2)}
                placeholder={'[{"label":"LinkedIn","url":"https://…"}]'}
              />
            </label>
            <button className="button primary" disabled={busy}>
              Save event settings <Check size={16} />
            </button>
          </form>
        </div>
      </>
    );
  const rows = result.rows || [];
  const content = !!contentTemplates[kind];
  const editable =
    content ||
    [
      "challenges",
      "mentors",
      "judges",
      "mentor-sessions",
      "certificates",
    ].includes(kind);
  return (
    <>
      <Notice message={message} error={message.startsWith("Error:")} />
      <div className="panel-heading">
        <span className="mini-label">
          {result.total} RECORDS / PAGE {page}
        </span>
        {editable && (
          <button className="button secondary" onClick={() => setEditing({})}>
            <Plus size={15} /> Add {kind.replaceAll("-", " ")}
          </button>
        )}
      </div>
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NAME / IDENTIFIER</th>
                <th>DETAILS</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r: Row) => (
                <tr key={r.id}>
                  <td>
                    {r.name ||
                      r.title ||
                      r.user?.name ||
                      r.mentor?.name ||
                      r.submission?.name ||
                      r.id}
                    <small>{r.id}</small>
                  </td>
                  <td>
                    {r.email ||
                      r.subtitle ||
                      r.team?.name ||
                      r.type ||
                      r.action ||
                      r.judge?.name ||
                      r.data?.category ||
                      r.data?.audience ||
                      r.data?.date ||
                      (r.start && new Date(r.start).toLocaleString()) ||
                      "—"}
                    {r.members && <small>{r.members.length} members</small>}
                    {typeof r.total === "number" && (
                      <small>Score: {r.total} / 100</small>
                    )}
                  </td>
                  <td>
                    <span className="pill">
                      {r.role ||
                        r.status ||
                        (r.revoked
                          ? "REVOKED"
                          : r.type && kind === "certificates"
                            ? "ISSUED"
                            : typeof r.locked === "boolean"
                              ? r.locked
                                ? "LOCKED"
                                : "DRAFT"
                              : typeof r.enabled === "boolean"
                                ? r.enabled
                                  ? "ENABLED"
                                  : "DISABLED"
                                : r.booking
                                  ? "BOOKED"
                                  : "ACTIVE")}
                    </span>
                    {r.published && <small>Public showcase</small>}
                  </td>
                  <td>
                    <div className="table-actions">
                      {editable && (
                        <button
                          className="small-button"
                          onClick={() => setEditing(r)}
                        >
                          Edit
                        </button>
                      )}
                      {kind === "participants" && (
                        <button
                          className="small-button"
                          onClick={() => setEditing(r)}
                        >
                          Change role
                        </button>
                      )}
                      {["submissions", "showcase"].includes(kind) && (
                        <button
                          className="small-button"
                          onClick={() => setEditing(r)}
                        >
                          Manage
                        </button>
                      )}
                      {kind === "evaluations" && (
                        <button
                          className="small-button"
                          disabled={busy || !r.locked}
                          onClick={() => save({ id: r.id })}
                        >
                          Reopen
                        </button>
                      )}
                      {["teams", "audit-logs"].includes(kind) && (
                        <button
                          className="small-button"
                          onClick={() => setEditing(r)}
                        >
                          View
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="A clean slate.">
          {editable
            ? "Add the first record when the details are confirmed."
            : "Records will appear as the event progresses."}
        </Empty>
      )}
      <div className="pagination">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} / {Math.max(1, Math.ceil(result.total / 25))}
        </span>
        <button
          disabled={page * 25 >= result.total}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
      {editing && (
        <div className="panel editor" key={kind + (editing.id || "new")}>
          <div className="panel-heading">
            <h3>{editing.id ? "Edit record" : "New record"}</h3>
            <button className="small-button" onClick={() => setEditing(null)}>
              Close
            </button>
          </div>
          {["teams", "audit-logs"].includes(kind) ? (
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 11 }}>
              {JSON.stringify(editing, null, 2)}
            </pre>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = Object.fromEntries(new FormData(e.currentTarget));
                try {
                  let payload: Row = {
                    ...fd,
                    ...(editing.id ? { id: editing.id } : {}),
                  };
                  if (content)
                    payload = {
                      ...payload,
                      data: Object.fromEntries(
                        Object.entries(fd)
                          .filter(([k]) => k.startsWith("data."))
                          .map(([k, v]) => [k.slice(5), v]),
                      ),
                      order: Number(fd.order || 0),
                      enabled: fd.enabled === "on",
                    };
                  if (["mentors", "judges"].includes(kind))
                    payload.data = Object.fromEntries(
                      Object.entries(fd)
                        .filter(([k]) => k.startsWith("data."))
                        .map(([k, v]) => [k.slice(5), v]),
                    );
                  if (kind === "challenges") {
                    payload.details = JSON.parse(String(fd.details));
                    payload.enabled = fd.enabled === "on";
                  }
                  if (["submissions", "showcase"].includes(kind))
                    payload.published = fd.published === "on";
                  if (kind === "certificates" && editing.id)
                    payload.revoked = fd.revoked === "on";
                  save(payload);
                } catch {
                  setMessage(
                    "Error: Check that the details contain valid JSON.",
                  );
                }
              }}
            >
              <div className="form-grid">
                {content && (
                  <>
                    <EditField
                      label="Title"
                      name="title"
                      value={editing.title}
                    />
                    <EditField
                      label="Display order"
                      name="order"
                      value={editing.order || 0}
                      type="number"
                    />
                    {Object.entries({
                      ...contentTemplates[kind],
                      ...editing.data,
                    }).map(([key, value]) => (
                      <EditField
                        key={key}
                        label={key}
                        name={"data." + key}
                        value={value}
                        textarea={[
                          "message",
                          "answer",
                          "description",
                          "perks",
                        ].includes(key)}
                        required={false}
                      />
                    ))}
                    <label className="field">
                      <span>
                        <input
                          name="enabled"
                          type="checkbox"
                          defaultChecked={editing.enabled !== false}
                          style={{ width: "auto", minHeight: 0 }}
                        />{" "}
                        Enabled / visible
                      </span>
                    </label>
                  </>
                )}
                {["mentors", "judges"].includes(kind) && (
                  <>
                    <EditField label="Name" name="name" value={editing.name} />
                    {[
                      "role",
                      "company",
                      "expertise",
                      "bio",
                      "photo",
                      "linkedin",
                    ].map((k) => (
                      <EditField
                        key={k}
                        label={k}
                        name={"data." + k}
                        value={editing.data?.[k]}
                        textarea={k === "bio"}
                        required={false}
                      />
                    ))}
                  </>
                )}
                {kind === "challenges" && (
                  <>
                    {[
                      "id",
                      "name",
                      "subtitle",
                      "description",
                      "category",
                      "difficulty",
                    ].map((k) => (
                      <EditField
                        key={k}
                        label={k}
                        name={k}
                        value={editing[k]}
                        textarea={k === "description"}
                      />
                    ))}
                    <label className="field wide">
                      <span>Challenge details (JSON)</span>
                      <textarea
                        className="json-editor"
                        name="details"
                        defaultValue={JSON.stringify(
                          editing.details || {
                            problem: "",
                            outcome: "",
                            ai: "",
                            cloud: "",
                            technologies: "",
                            rules: "",
                            evaluation: "",
                            resources: "",
                          },
                          null,
                          2,
                        )}
                        required
                      />
                    </label>
                    <label className="field">
                      <span>
                        <input
                          name="enabled"
                          type="checkbox"
                          defaultChecked={editing.enabled !== false}
                          style={{ width: "auto", minHeight: 0 }}
                        />{" "}
                        Enabled
                      </span>
                    </label>
                  </>
                )}
                {kind === "participants" && (
                  <label className="field">
                    <span>Role for {editing.email}</span>
                    <select name="role" defaultValue={editing.role}>
                      {[
                        "PARTICIPANT",
                        "MENTOR",
                        "JUDGE",
                        "VOLUNTEER",
                        "ORGANIZER",
                        "ADMIN",
                      ].map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                )}
                {["submissions", "showcase"].includes(kind) && (
                  <>
                    <label className="field">
                      <span>Submission status</span>
                      <select name="status" defaultValue={editing.status}>
                        {[
                          "DRAFT",
                          "SUBMITTED",
                          "LOCKED",
                          "UNDER REVIEW",
                          "FINALIST",
                          "WINNER",
                        ].map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>
                        <input
                          name="published"
                          type="checkbox"
                          defaultChecked={editing.published}
                          style={{ width: "auto", minHeight: 0 }}
                        />{" "}
                        Publish to showcase
                      </span>
                    </label>
                    <div className="wide">
                      <ProjectDetails project={editing} />
                    </div>
                  </>
                )}
                {kind === "mentor-sessions" && (
                  <>
                    <label className="field">
                      <span>Mentor</span>
                      <select
                        name="mentorId"
                        required
                        defaultValue={editing.mentorId}
                      >
                        {(options.rows || []).map((m: Row) => (
                          <option value={m.id} key={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <EditField
                      label="Start (ISO date with timezone)"
                      name="start"
                      value={editing.start}
                    />
                    <EditField
                      label="End (ISO date with timezone)"
                      name="end"
                      value={editing.end}
                    />
                  </>
                )}
                {kind === "certificates" &&
                  (editing.id ? (
                    <label className="field">
                      <span>
                        <input
                          name="revoked"
                          type="checkbox"
                          defaultChecked={editing.revoked}
                          style={{ width: "auto", minHeight: 0 }}
                        />{" "}
                        Revoke certificate
                      </span>
                    </label>
                  ) : (
                    <>
                      <EditField label="Participant user ID" name="userId" />
                      <label className="field">
                        <span>Certificate type</span>
                        <select name="type">
                          {[
                            "Participant",
                            "Finalist",
                            "Winner",
                            "Mentor",
                            "Judge",
                            "Volunteer",
                          ].map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  ))}
              </div>
              <div className="action-row">
                <button className="button primary" disabled={busy}>
                  Save changes <Check size={15} />
                </button>
                {editing.id &&
                  (content ||
                    ["mentors", "judges", "mentor-sessions"].includes(
                      kind,
                    )) && (
                    <button
                      type="button"
                      className="small-button danger"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Delete this record? This action cannot be undone.",
                          )
                        )
                          save({ id: editing.id, delete: true });
                      }}
                    >
                      Delete record
                    </button>
                  )}
              </div>
            </form>
          )}
        </div>
      )}
      {kind === "judges" && (
        <div className="panel" style={{ marginTop: 25 }}>
          <h3>Assign a project to a judge</h3>
          <p>
            Use the judge’s user ID from Participants and the project ID from
            Submissions. Set the account role to JUDGE first.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(
                Object.fromEntries(new FormData(e.currentTarget)),
                "assignments",
              );
            }}
          >
            <div className="form-grid">
              <EditField name="judgeId" label="Judge user ID" />
              <EditField name="submissionId" label="Submission ID" />
            </div>
            <button className="button secondary" disabled={busy}>
              Assign project <Plus size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
function EditField({
  name,
  label,
  value = "",
  textarea = false,
  type = "text",
  required = true,
}: {
  name: string;
  label: string;
  value?: unknown;
  textarea?: boolean;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className={"field " + (textarea ? "wide" : "")}>
      <span style={{ textTransform: "capitalize" }}>{label}</span>
      {textarea ? (
        <textarea
          name={name}
          defaultValue={String(value || "")}
          required={required}
        />
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={String(value ?? "")}
          required={required}
        />
      )}
    </label>
  );
}
export function ProjectDetails({ project }: { project: Row }) {
  return (
    <div>
      {Object.entries(project.data || {}).map(([key, value]) =>
        value ? (
          <div className="detail-block" key={key}>
            <h3 style={{ textTransform: "capitalize" }}>
              {key.replaceAll("_", " ")}
            </h3>
            {safeUrl(value) ? (
              <a
                className="text-link"
                href={safeUrl(value)}
                target="_blank"
                rel="noreferrer"
              >
                Open {key.replaceAll("_", " ")} ↗
              </a>
            ) : (
              <p style={{ whiteSpace: "pre-wrap" }}>{String(value)}</p>
            )}
          </div>
        ) : null,
      )}
    </div>
  );
}
function JudgePanel({ path }: { path: string }) {
  const [items, setItems] = useState<Row[] | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    () =>
      api("judge/submissions")
        .then(setItems)
        .catch((e) => setMessage("Error: " + e.message)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);
  const id = path.split("/")[3];
  const item = items?.find((a) => a.submissionId === id);
  const project = item?.submission;
  const evaluation = project?.evaluations?.[0];
  if (!items)
    return (
      <>
        <Notice message={message} error />
        <Busy />
      </>
    );
  return (
    <>
      <Notice message={message} error={message.startsWith("Error:")} />
      {id ? (
        project ? (
          <>
            <div className="panel" style={{ marginBottom: 24 }}>
              <span className="mini-label">
                {project.team.name} / {project.team.challenge?.name}
              </span>
              <h2 style={{ fontSize: 35, marginTop: 15 }}>{project.name}</h2>
              <ProjectDetails project={project} />
            </div>
            <EvaluationForm
              key={id}
              evaluation={evaluation}
              busy={busy}
              onSave={async (payload) => {
                setBusy(true);
                try {
                  await api("judge/evaluate", { ...payload, submissionId: id });
                  setMessage(
                    payload.submit
                      ? "Evaluation submitted and locked."
                      : "Evaluation draft saved.",
                  );
                  await load();
                } catch (e) {
                  setMessage("Error: " + (e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </>
        ) : (
          <Empty title="Project unavailable">
            This project is not assigned to your account.
          </Empty>
        )
      ) : (
        <>
          <div className="dashboard-stats">
            {[
              ["Assigned projects", items.length],
              [
                "Pending evaluations",
                items.filter((a) => !a.submission.evaluations[0]?.locked)
                  .length,
              ],
              [
                "Completed evaluations",
                items.filter((a) => a.submission.evaluations[0]?.locked).length,
              ],
            ].map(([label, n]) => (
              <div className="stat-card" key={label}>
                <span>{label}</span>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          {items.length ? (
            <div className="selection-grid">
              {items.map((a) => (
                <div className="panel" key={a.id}>
                  <span className="mini-label">{a.submission.team.name}</span>
                  <h3 style={{ marginTop: 12 }}>{a.submission.name}</h3>
                  <p>{a.submission.description}</p>
                  <span className="pill">
                    {a.submission.evaluations[0]?.locked
                      ? "COMPLETED"
                      : "PENDING EVALUATION"}
                  </span>
                  <div className="action-row">
                    <Button
                      href={"/judge/evaluate/" + a.submissionId}
                      secondary
                    >
                      Review project
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="Ready for the next breakthrough.">
              Your assigned projects will appear here.
            </Empty>
          )}
        </>
      )}
    </>
  );
}
function EvaluationForm({
  evaluation,
  busy,
  onSave,
}: {
  evaluation?: Row;
  busy: boolean;
  onSave: (p: Row) => Promise<void>;
}) {
  const [scores, setScores] = useState<number[]>(
    evaluation?.scores || criteria.map(() => 0),
  );
  const locked = evaluation?.locked;
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        const native = e.nativeEvent as SubmitEvent;
        const fd = new FormData(e.currentTarget);
        onSave({
          scores,
          comments: fd.get("comments"),
          submit: (native.submitter as HTMLButtonElement)?.value === "submit",
        });
      }}
    >
      <div className="panel-heading">
        <h3>Evaluation rubric</h3>
        <span className="pill">{locked ? "LOCKED" : "DRAFT"}</span>
      </div>
      {criteria.map(([label, max], i) => (
        <label className="score-row" key={label}>
          <span>{label}</span>
          <span>
            <input
              type="number"
              min={0}
              max={max}
              step={1}
              required
              value={scores[i]}
              disabled={locked}
              onChange={(e) =>
                setScores(
                  scores.map((s, j) => (j === i ? Number(e.target.value) : s)),
                )
              }
            />{" "}
            <small>/ {max}</small>
          </span>
        </label>
      ))}
      <div className="score-total">
        <span>Total</span>
        <strong>{scores.reduce((a, b) => a + b, 0)} / 100</strong>
      </div>
      <label className="field">
        <span>Confidential judge comments</span>
        <textarea
          name="comments"
          maxLength={10000}
          defaultValue={evaluation?.comments || ""}
          readOnly={locked}
        />
      </label>
      <div className="action-row">
        <button
          className="button secondary"
          name="action"
          value="draft"
          disabled={busy || locked}
        >
          Save draft
        </button>
        <button
          className="button primary"
          name="action"
          value="submit"
          disabled={busy || locked}
        >
          Submit evaluation <Check size={15} />
        </button>
      </div>
    </form>
  );
}
