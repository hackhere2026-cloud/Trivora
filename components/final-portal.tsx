"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Github,
  Globe,
  Instagram,
  Key,
  Linkedin,
  Lock,
  LogOut,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Twitter,
  Upload,
  UploadCloud,
  User,
  Users,
  Video,
} from "lucide-react";
import Core from "./core";
import { Busy, Countdown, Label, Notice, api } from "./ui";
import { PublicData } from "./public";
import { FinalTrackReveal } from "./final-track-reveal";
import { ChallengeData } from "@/lib/content";
import { safeUrl } from "@/lib/rules";

export type FinalMember = {
  id: string;
  name: string;
  email: string;
  phone: string;
  isLeader: boolean;
};

export type FinalSubmission = {
  id: string;
  name: string;
  description: string;
  status: string;
  published: boolean;
  gitRepoUrl: string;
  presentationUrl: string;
  demoVideoUrl: string;
  updatedAt: string;
  avgScore: number | null;
  evaluationCount: number;
};

export type FinalTeam = {
  id: string;
  name: string;
  passcode?: string;
  challengeId: string | null;
  challenge: ChallengeData | null;
  trackRevealed: boolean;
  leaderId: string;
  leaderName: string;
  leaderEmail: string;
  leaderPhone: string;
  members: FinalMember[];
  submission: FinalSubmission | null;
  createdAt: string;
};

type ImportRow = {
  id: string;
  name: string;
  leaderName: string;
  leaderPhone: string;
  passcode: string;
  memberNames: string[];
};

const COMMUNITY_HANDLES = [
  {
    label: "Instagram",
    handle: "@hackhere_connect",
    note: "Live event stories, photos & winner reveals.",
    url: "https://www.instagram.com/hackhere_connect",
    icon: Instagram,
  },
  {
    label: "LinkedIn",
    handle: "HackHere",
    note: "Networking, hiring partners & certificates.",
    url: "https://www.linkedin.com/in/hackhere/",
    icon: Linkedin,
  },
  {
    label: "Official Portal",
    handle: "hackhere.in",
    note: "Upcoming hackathons & community hub.",
    url: "https://hackhere.in",
    icon: Globe,
  },
  {
    label: "Twitter / X",
    handle: "@hackhere",
    note: "Share your sprint with #TRIVORA2026.",
    url: "https://x.com/hackhere",
    icon: Twitter,
  },
];

function parseImportRow(parts: string[], idx: number): ImportRow {
  const offset = /^\d+$/.test(parts[0]) && parts.length >= 6 ? 1 : 0;
  const id = (parts[offset] || `TRV${String(idx + 1).padStart(3, "0")}`)
    .toUpperCase()
    .trim();
  const name = (parts[offset + 1] || `Team ${id}`).trim();
  const leaderName = (parts[offset + 3] || "Team Leader").trim();
  const leaderPhone = (parts[offset + 4] || "0000000000").trim();
  const memberNames = [
    parts[offset + 5],
    parts[offset + 6],
    parts[offset + 7],
    parts[offset + 8],
  ]
    .map((m) => (m || "").trim())
    .filter((m) => m && m !== "-" && m !== "N/A");

  return {
    id,
    name,
    leaderName,
    leaderPhone,
    passcode: leaderPhone,
    memberNames,
  };
}

function parseImportText(text: string): ImportRow[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    const arr = JSON.parse(trimmed);
    if (Array.isArray(arr)) return arr as ImportRow[];
  }
  const rows: ImportRow[] = [];
  const lines = trimmed.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    let parts: string[];
    if (raw.includes("|")) {
      parts = raw.split("|").map((p) => p.trim());
      if (parts[0] === "") parts.shift();
      if (parts[parts.length - 1] === "") parts.pop();
      if (parts.every((p) => /^-+$/.test(p) || p === "")) continue;
    } else if (raw.includes("\t")) {
      parts = raw.split("\t").map((p) => p.trim());
    } else if (raw.includes(";") && !raw.includes(",")) {
      parts = raw
        .split(";")
        .map((p) => p.replace(/^["']|["']$/g, "").trim());
    } else {
      parts = raw
        .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
        .map((p) => p.replace(/^["']|["']$/g, "").trim());
    }
    const c0 = (parts[0] || "").toLowerCase();
    const c1 = (parts[1] || "").toLowerCase();
    if (
      ["sno", "s.no", "sl no", "sl.no", "#"].includes(c0) ||
      c1.includes("team id") ||
      c1 === "teamid"
    )
      continue;
    if (parts.length >= 4) rows.push(parseImportRow(parts, i));
  }
  return rows;
}

export function FinalPortal({ data }: { data: PublicData }) {
  const [loading, setLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [team, setTeam] = useState<FinalTeam | null>(null);
  const [settings, setSettings] = useState(data.settings);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadState = useCallback(async () => {
    try {
      const res = await api("final/state");
      setPreviewMode(Boolean(res.previewMode));
      setIsAdmin(Boolean(res.isAdmin));
      setTeam(res.team || null);
      if (res.settings) setSettings(res.settings);
      setError("");
    } catch (e) {
      if (data.connected) setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [data.connected]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  async function signOut() {
    setError("");
    setMessage("");
    try {
      await api("auth/logout", {});
    } catch {
      // Clear client state even if session already expired.
    }
    setIsAdmin(false);
    setTeam(null);
    setMessage("Signed out of TRIVORA Final Portal.");
  }

  if (loading) return <Busy />;

  return (
    <main id="main" className="final-shell">
      {!data.connected && !previewMode && (
        <div className="final-banner">
          <Notice
            message="Database connection is not active on this host. Live authentication and submissions require PostgreSQL."
            error
          />
        </div>
      )}
      {previewMode && (
        <div className="final-banner">
          <Notice message="Local development preview mode (in-memory sample data, no PostgreSQL connected)." />
        </div>
      )}
      {error && (
        <div className="final-banner">
          <Notice message={error} error />
        </div>
      )}
      {message && (
        <div className="final-banner">
          <Notice message={message} />
        </div>
      )}

      {isAdmin ? (
        <AdminFinalView
          challenges={data.challenges}
          onSignOut={signOut}
          setError={setError}
          setMessage={setMessage}
        />
      ) : team ? (
        team.submission && team.submission.status !== "DRAFT" ? (
          <LockedReceiptView team={team} onSignOut={signOut} />
        ) : (
          <TeamFinalView
            team={team}
            challenges={data.challenges}
            settings={settings}
            onTeamUpdate={setTeam}
            onSignOut={signOut}
            setError={setError}
            setMessage={setMessage}
          />
        )
      ) : (
        <FinalAuthGate
          canSubmit={data.connected || previewMode}
          onSuccess={({ isAdmin: adminFlag, team: nextTeam }) => {
            setError("");
            setIsAdmin(adminFlag);
            setTeam(nextTeam);
          }}
        />
      )}
    </main>
  );
}

function FinalAuthGate({
  canSubmit,
  onSuccess,
}: {
  canSubmit: boolean;
  onSuccess: (res: { isAdmin: boolean; team: FinalTeam | null }) => void;
}) {
  const [mode, setMode] = useState<"team" | "admin">("team");
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      if (mode === "admin") {
        await api("final/auth/admin", {
          email: identifier,
          password: secret,
        });
        onSuccess({ isAdmin: true, team: null });
      } else {
        const res = await api("final/auth/team", {
          teamId: identifier,
          passcode: secret,
        });
        onSuccess({ isAdmin: false, team: res.team });
      }
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-story">
        <Label>TRIVORA 2026 / FINAL SPRINT PORTAL</Label>
        <h1>
          FINAL
          <br />
          PORTAL.
          <br />
          <span className="gradient-text">SHIP IT.</span>
        </h1>
        <p>
          Verify your roster, collapse your official challenge signal, and lock
          your repository and presentation links for jury evaluation.
        </p>
        <Core />
      </div>

      <div className="auth-form panel final-auth-card">
        <div className="final-mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "team"}
            className={mode === "team" ? "active" : ""}
            onClick={() => {
              setMode("team");
              setIdentifier("");
              setSecret("");
              setErr("");
            }}
          >
            <Users size={14} /> Participant Team
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "admin"}
            className={mode === "admin" ? "active" : ""}
            onClick={() => {
              setMode("admin");
              setIdentifier("");
              setSecret("");
              setErr("");
            }}
          >
            <ShieldCheck size={14} /> Organizer Admin
          </button>
        </div>

        <div className="final-auth-head">
          <div className="final-auth-icon">
            {mode === "admin" ? <Shield size={22} /> : <Key size={22} />}
          </div>
          <span className="mini-label">
            {mode === "admin"
              ? "02 // ORGANIZER CONTROL"
              : "01 // TEAM AUTHENTICATION"}
          </span>
          <h2>
            {mode === "admin"
              ? "Organizer console sign in."
              : "Connect your team portal."}
          </h2>
          <p>
            {mode === "admin"
              ? "Sign in with an administrator or organizer account to manage teams, track reveals, and live submissions."
              : "Enter your Team ID (or team name) and your Team Lead phone number or team passcode."}
          </p>
        </div>

        <form onSubmit={submit}>
          <label className="field">
            <span>
              {mode === "admin" ? "Organizer email" : "Team ID or Name"}
            </span>
            <input
              type={mode === "admin" ? "email" : "text"}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                mode === "admin" ? "admin@trivora.in" : "e.g. TRV-2026-A1B2C3D4"
              }
              autoComplete={mode === "admin" ? "email" : "username"}
            />
          </label>

          <label className="field">
            <span>
              {mode === "admin"
                ? "Password"
                : "Passcode / Team Lead phone number"}
            </span>
            <div className="final-password-wrap">
              <input
                type={showSecret ? "text" : "password"}
                required
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={
                  mode === "admin" ? "Your account password" : "e.g. 9876543210"
                }
                autoComplete={
                  mode === "admin" ? "current-password" : "off"
                }
              />
              <button
                type="button"
                className="final-eye-btn"
                onClick={() => setShowSecret(!showSecret)}
                aria-label={showSecret ? "Hide secret" : "Show secret"}
              >
                {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <Notice message={err} error />

          <button
            className="button primary"
            type="submit"
            disabled={busy || !canSubmit}
          >
            {busy
              ? "Authenticating..."
              : mode === "admin"
                ? "Open Admin Control Center"
                : "Enter Final Portal"}
            <ArrowUpRight size={16} />
          </button>
        </form>

        <div className="form-bottom">
          <Link href="/login">Standard account login</Link>
          <Link href="/dashboard">Participant workspace</Link>
        </div>
      </div>
    </div>
  );
}

function TeamFinalView({
  team,
  challenges,
  settings,
  onTeamUpdate,
  onSignOut,
  setError,
  setMessage,
}: {
  team: FinalTeam;
  challenges: ChallengeData[];
  settings: PublicData["settings"];
  onTeamUpdate: (t: FinalTeam) => void;
  onSignOut: () => void;
  setError: (s: string) => void;
  setMessage: (s: string) => void;
}) {
  const [projectName, setProjectName] = useState(
    team.submission?.name || `${team.name} — Final Sprint`,
  );
  const [summary, setSummary] = useState(team.submission?.description || "");
  const [gitRepoUrl, setGitRepoUrl] = useState(
    team.submission?.gitRepoUrl || "",
  );
  const [presentationUrl, setPresentationUrl] = useState(
    team.submission?.presentationUrl || "",
  );
  const [demoVideoUrl, setDemoVideoUrl] = useState(
    team.submission?.demoVideoUrl || "",
  );
  const [saving, setSaving] = useState(false);

  async function handleReveal(challengeId?: string) {
    setError("");
    const res = await api("final/reveal", { challengeId });
    if (res.team) onTeamUpdate(res.team);
    setMessage("Challenge track revealed and synced.");
  }

  async function handleSave(lockFinal: boolean) {
    if (
      lockFinal &&
      !confirm(
        "Lock your final submission? Once submitted, updates are disabled unless reopened by an organizer.",
      )
    )
      return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await api("final/submit", {
        projectName,
        summary,
        gitRepoUrl,
        presentationUrl,
        demoVideoUrl,
        lockFinal,
      });
      if (res.team) onTeamUpdate(res.team);
      setMessage(
        lockFinal
          ? "Final project locked and submitted for jury evaluation."
          : "Draft saved to TRIVORA database.",
      );
    } catch (ex) {
      setError((ex as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const slots = Array.from({ length: Math.max(4, team.members.length) }).map(
    (_, i) => team.members[i] || null,
  );

  return (
    <div className="final-container">
      <div className="final-top-bar panel">
        <div>
          <span className="mini-label">// TEAM ID: {team.id}</span>
          <h1>
            Welcome, <span className="accent">{team.name}</span>
          </h1>
        </div>
        <div className="final-top-actions">
          <span className="pill">
            <Lock size={12} /> Verified Roster ({team.members.length} / 4)
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="small-button danger"
          >
            <LogOut size={13} /> Sign out
          </button>
        </div>
      </div>

      <Countdown date={settings.submissionDeadline} compact />

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="mini-label">01 // VERIFIED PARTICIPANT ROSTER</span>
            <h3 style={{ marginTop: 8 }}>Team Details</h3>
          </div>
          <span className="final-badge-ok">
            <CheckCircle2 size={14} /> Official Roster
          </span>
        </div>
        <div className="final-roster-grid">
          {slots.map((m, idx) => (
            <div
              key={m?.id || `slot-${idx}`}
              className={"final-member-card " + (m?.isLeader ? "leader" : "")}
            >
              <div className="final-member-head">
                <span className="pill">
                  {m?.isLeader
                    ? "TEAM LEADER"
                    : idx === 0
                      ? "TEAM LEADER"
                      : `MEMBER 0${idx}`}
                </span>
                <User size={15} className={m?.isLeader ? "accent" : "muted"} />
              </div>
              <strong>{m?.name || "(Slot Open)"}</strong>
              {m?.isLeader && m.phone && (
                <small>
                  <Phone size={12} /> {m.phone}
                </small>
              )}
              {m?.email && !m.email.endsWith("@team.trivora.local") && (
                <small>{m.email}</small>
              )}
            </div>
          ))}
        </div>
      </section>

      <FinalTrackReveal
        teamId={team.id}
        challenge={team.challenge}
        challenges={challenges}
        revealed={team.trackRevealed}
        onReveal={handleReveal}
      />

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span className="mini-label">03 // FINAL PROJECT SUBMISSION</span>
            <h3 style={{ marginTop: 8 }}>
              Repository, Presentation & Demo Links
            </h3>
          </div>
          <span className="pill">
            <Upload size={12} /> {team.submission?.status || "DRAFT"}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(true);
          }}
          className="final-submit-form"
        >
          <div className="form-grid">
            <label className="field">
              <span>Project Title</span>
              <input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Your project name"
                maxLength={200}
              />
            </label>
            <label className="field">
              <span>Live Demo / Video URL (Optional)</span>
              <input
                type="url"
                value={demoVideoUrl}
                onChange={(e) => setDemoVideoUrl(e.target.value)}
                placeholder="https://your-demo.vercel.app or YouTube/Loom link"
              />
            </label>
          </div>

          <label className="field">
            <span>Executive Summary</span>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Briefly describe the problem solved, Generative AI usage, and cloud architecture."
              maxLength={5000}
            />
          </label>

          <div className="form-grid">
            <label className="field">
              <span>
                <Github size={13} /> GitHub / Git Repository Link (Required to
                lock)
              </span>
              <input
                type="url"
                required
                value={gitRepoUrl}
                onChange={(e) => setGitRepoUrl(e.target.value)}
                placeholder="https://github.com/your-team/trivora-project"
              />
            </label>
            <label className="field">
              <span>
                <FileText size={13} /> Presentation / Drive Link (Optional)
              </span>
              <input
                type="url"
                value={presentationUrl}
                onChange={(e) => setPresentationUrl(e.target.value)}
                placeholder="https://docs.google.com/presentation/d/..."
              />
              <small>
                Ensure sharing is set to “Anyone with the link can view”.
              </small>
            </label>
          </div>

          <div className="action-row">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="button secondary"
            >
              Save Draft
            </button>
            <button type="submit" disabled={saving} className="button primary">
              {saving ? "Submitting..." : "Lock & Submit Final Project"}
              <ArrowUpRight size={16} />
            </button>
          </div>
        </form>
      </section>

      <CommunityHandlesRibbon />
    </div>
  );
}

function LockedReceiptView({
  team,
  onSignOut,
}: {
  team: FinalTeam;
  onSignOut: () => void;
}) {
  const git = safeUrl(team.submission?.gitRepoUrl || "");
  const ppt = safeUrl(team.submission?.presentationUrl || "");
  const demo = safeUrl(team.submission?.demoVideoUrl || "");

  return (
    <div className="final-container">
      <div className="final-top-bar panel">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="final-badge-ok">
            <Lock size={13} /> FINAL SUBMISSION RECORDED & LOCKED
          </span>
          <span className="muted" style={{ fontSize: 12 }}>
            Team ID: <strong style={{ color: "#f8f7ff" }}>{team.id}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="small-button danger"
        >
          <LogOut size={13} /> Sign out
        </button>
      </div>

      <section className="panel final-receipt-hero">
        <div className="success-icon">
          <CheckCircle2 size={28} />
        </div>
        <span className="pill">
          <Sparkles size={12} /> HACKHERE · TRIVORA 2026
        </span>
        <h1>THANK YOU FOR BUILDING.</h1>
        <p className="final-receipt-team">
          Team <strong>{team.name}</strong> ({team.id})
        </p>
        <p className="muted" style={{ maxWidth: 640, margin: "0 auto 28px" }}>
          Your 24-hour sprint submission for{" "}
          <strong style={{ color: "#f8f7ff" }}>
            {team.challenge?.name || "TRIVORA 2026"}
          </strong>{" "}
          is officially recorded and queued for jury evaluation.
        </p>

        {team.challenge && (
          <div className="final-receipt-challenge">
            <span className="mini-label">// ASSIGNED CHALLENGE TRACK</span>
            <strong>
              {team.challenge.name} — {team.challenge.subtitle}
            </strong>
          </div>
        )}

        <div className="final-receipt-links">
          <div className="final-link-card">
            <div className="final-link-head">
              <span>
                <Github size={15} /> Git Repository
              </span>
              <span className="pill">Recorded</span>
            </div>
            <p className="final-truncate">{git || "Not provided"}</p>
            {git && (
              <a
                href={git}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                Open repository <ExternalLink size={12} />
              </a>
            )}
          </div>

          <div className="final-link-card">
            <div className="final-link-head">
              <span>
                <FileText size={15} /> Presentation Link
              </span>
              <span className="pill">Optional</span>
            </div>
            <p className="final-truncate">{ppt || "Not provided"}</p>
            {ppt && (
              <a
                href={ppt}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                Open deck <ExternalLink size={12} />
              </a>
            )}
          </div>

          <div className="final-link-card">
            <div className="final-link-head">
              <span>
                <Video size={15} /> Demo / Live Link
              </span>
              <span className="pill">Optional</span>
            </div>
            <p className="final-truncate">{demo || "Not provided"}</p>
            {demo && (
              <a
                href={demo}
                target="_blank"
                rel="noopener noreferrer"
                className="text-link"
              >
                Open demo <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>

        <div className="final-lock-pill">
          <Lock size={13} /> Final Submission Locked · Status:{" "}
          {team.submission?.status}
        </div>
      </section>

      <CommunityHandlesRibbon />
    </div>
  );
}

function CommunityHandlesRibbon() {
  return (
    <section className="panel final-handles-panel">
      <div className="panel-heading">
        <div>
          <span className="mini-label">STAY CONNECTED WITH THE COMMUNITY</span>
          <h3 style={{ marginTop: 8 }}>Official Handles of HackHere</h3>
        </div>
        <span className="pill">HACKHERE · TRIVORA 2026</span>
      </div>
      <div className="final-handles-grid">
        {COMMUNITY_HANDLES.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.label}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="final-handle-card"
            >
              <div className="final-handle-top">
                <Icon size={18} className="accent" />
                <ExternalLink size={13} className="muted" />
              </div>
              <span className="mini-label">{item.label}</span>
              <strong>{item.handle}</strong>
              <p>{item.note}</p>
            </a>
          );
        })}
      </div>
    </section>
  );
}

function AdminFinalView({
  challenges,
  onSignOut,
  setError,
  setMessage,
}: {
  challenges: ChallengeData[];
  onSignOut: () => void;
  setError: (s: string) => void;
  setMessage: (s: string) => void;
}) {
  const [teams, setTeams] = useState<FinalTeam[]>([]);
  const [view, setView] = useState<"database" | "rosters" | "submissions">(
    "database",
  );
  const [search, setSearch] = useState("");
  const [filterChallenge, setFilterChallenge] = useState("ALL");
  const [filterReveal, setFilterReveal] = useState("ALL");
  const [filterSubmission, setFilterSubmission] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState("");
  const [editing, setEditing] = useState<FinalTeam | null>(null);
  const [creating, setCreating] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const fetchTeams = useCallback(async (manual = false) => {
    if (manual) setSyncing(true);
    try {
      const res = await api("final/admin/teams");
      setTeams(res.teams || []);
      setLastSync(new Date().toLocaleTimeString());
      if (manual) setMessage("Teams database synced.");
    } catch (ex) {
      if (manual) setError((ex as Error).message);
    } finally {
      if (manual) setSyncing(false);
    }
  }, [setError, setMessage]);

  useEffect(() => {
    fetchTeams(false);
    const id = setInterval(() => fetchTeams(false), 5000);
    return () => clearInterval(id);
  }, [fetchTeams]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      const matchSearch =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q) ||
        t.leaderPhone.toLowerCase().includes(q) ||
        (t.challenge?.name || "").toLowerCase().includes(q) ||
        (t.submission?.gitRepoUrl || "").toLowerCase().includes(q) ||
        (t.submission?.presentationUrl || "").toLowerCase().includes(q);
      const matchChallenge =
        filterChallenge === "ALL" || t.challengeId === filterChallenge;
      const matchReveal =
        filterReveal === "ALL" ||
        (filterReveal === "REVEALED" && t.trackRevealed) ||
        (filterReveal === "PENDING" && !t.trackRevealed);
      const hasGit = Boolean(t.submission?.gitRepoUrl);
      const hasPpt = Boolean(t.submission?.presentationUrl);
      const matchSub =
        filterSubmission === "ALL" ||
        (filterSubmission === "GIT" && hasGit) ||
        (filterSubmission === "PPT" && hasPpt) ||
        (filterSubmission === "BOTH" && hasGit && hasPpt) ||
        (filterSubmission === "MISSING" && (!hasGit || !hasPpt));
      const status = t.submission?.status || "NOT_STARTED";
      const matchStatus = filterStatus === "ALL" || status === filterStatus;
      return (
        matchSearch &&
        matchChallenge &&
        matchReveal &&
        matchSub &&
        matchStatus
      );
    });
  }, [
    teams,
    search,
    filterChallenge,
    filterReveal,
    filterSubmission,
    filterStatus,
  ]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const suggestedId = useMemo(() => {
    const maxNum = teams.reduce((max, t) => {
      const m = t.id.match(/(\d+)$/);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    return `TRV-2026-${String(maxNum + 1).padStart(3, "0")}`;
  }, [teams]);

  async function resetReveals() {
    if (
      !confirm(
        "Reset all team signal reveals back to the sealed superposition state?",
      )
    )
      return;
    try {
      const res = await api("final/admin/reset-reveals", {});
      setTeams(res.teams || []);
      setMessage("All team challenge reveals have been reset.");
    } catch (ex) {
      setError((ex as Error).message);
    }
  }

  async function deleteTeam(teamId: string, name: string) {
    if (!confirm(`Permanently delete team "${name}" (${teamId})?`)) return;
    try {
      const res = await api("final/admin/team/delete", { teamId });
      setTeams(res.teams || []);
      setEditing(null);
      setMessage(`Deleted team ${teamId}.`);
    } catch (ex) {
      setError((ex as Error).message);
    }
  }

  const stats = [
    ["Total Teams", teams.length, "Active in Final Portal"],
    [
      "Assigned Track",
      teams.filter((t) => Boolean(t.challengeId)).length,
      "Challenge mapped",
    ],
    [
      "Signals Revealed",
      teams.filter((t) => t.trackRevealed).length,
      `of ${teams.length} teams`,
    ],
    [
      "GitHub Repos",
      teams.filter((t) => Boolean(t.submission?.gitRepoUrl)).length,
      "Repository links",
    ],
    [
      "Presentations",
      teams.filter((t) => Boolean(t.submission?.presentationUrl)).length,
      "Deck links",
    ],
    [
      "Final Submitted",
      teams.filter(
        (t) => t.submission && t.submission.status !== "DRAFT",
      ).length,
      "Locked for judging",
    ],
  ];

  return (
    <div className="final-container">
      <div className="final-top-bar panel">
        <div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <span className="pill">
              <ShieldCheck size={12} /> MASTER ADMIN CONSOLE
            </span>
            <span className="final-badge-ok">
              <span className="status-dot" /> LIVE SYNC{" "}
              {lastSync ? `(${lastSync})` : "ACTIVE"}
            </span>
          </div>
          <h1 style={{ marginTop: 10 }}>
            TRIVORA <span className="accent">Final Control Center</span>
          </h1>
        </div>

        <div className="final-top-actions">
          <button
            type="button"
            onClick={() => fetchTeams(true)}
            disabled={syncing}
            className="small-button"
          >
            <RefreshCw size={13} className={syncing ? "spin" : ""} /> Sync Now
          </button>
          <button type="button" onClick={resetReveals} className="small-button">
            <RotateCcw size={13} /> Reset Reveals
          </button>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="small-button primary-pill"
          >
            <Plus size={13} /> Add Team
          </button>
          <button
            type="button"
            onClick={() => setShowImport(!showImport)}
            className="small-button"
          >
            <FileSpreadsheet size={13} /> Bulk Import
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="small-button danger"
          >
            <LogOut size={13} /> Sign out
          </button>
        </div>
      </div>

      <div className="final-kpi-grid">
        {stats.map(([label, val, note]) => (
          <div className="stat-card" key={String(label)}>
            <span>{label}</span>
            <strong>{val}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>

      {showImport && (
        <BulkImportPanel
          onImported={(nextTeams, count) => {
            setTeams(nextTeams);
            setShowImport(false);
            setMessage(`Imported ${count} teams into PostgreSQL.`);
          }}
          onClose={() => setShowImport(false)}
          setError={setError}
        />
      )}

      <section className="panel">
        <div className="final-view-tabs">
          {(
            [
              ["database", `Main Database (${teams.length})`],
              ["rosters", "Team Rosters"],
              [
                "submissions",
                `Live Submissions (${
                  teams.filter(
                    (t) =>
                      t.submission?.gitRepoUrl ||
                      t.submission?.presentationUrl,
                  ).length
                })`,
              ],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={view === key ? "active" : ""}
              onClick={() => setView(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="final-filters">
          <div className="search-field" style={{ flex: 1, minWidth: 240 }}>
            <Search size={15} className="muted" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search team ID, name, leader, phone, track, repo..."
            />
          </div>
          <select
            value={filterChallenge}
            onChange={(e) => {
              setFilterChallenge(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Challenges</option>
            {challenges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterReveal}
            onChange={(e) => {
              setFilterReveal(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Signal States</option>
            <option value="REVEALED">Revealed</option>
            <option value="PENDING">Pending Collapse</option>
          </select>
          <select
            value={filterSubmission}
            onChange={(e) => {
              setFilterSubmission(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Submissions</option>
            <option value="GIT">Has GitHub</option>
            <option value="PPT">Has Deck</option>
            <option value="BOTH">Both Links</option>
            <option value="MISSING">Missing Links</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="LOCKED">Locked</option>
            <option value="UNDER REVIEW">Under Review</option>
            <option value="FINALIST">Finalist</option>
            <option value="WINNER">Winner</option>
            <option value="NOT_STARTED">Not Started</option>
          </select>
        </div>

        <div className="final-filter-meta">
          <span>
            Showing {filtered.length} of {teams.length} teams
          </span>
          {(search ||
            filterChallenge !== "ALL" ||
            filterReveal !== "ALL" ||
            filterSubmission !== "ALL" ||
            filterStatus !== "ALL") && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setSearch("");
                setFilterChallenge("ALL");
                setFilterReveal("ALL");
                setFilterSubmission("ALL");
                setFilterStatus("ALL");
                setPage(1);
              }}
            >
              Reset filters
            </button>
          )}
        </div>

        {view === "database" && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Team ID</th>
                  <th>Team Name</th>
                  <th>Challenge</th>
                  <th>Signal</th>
                  <th>Leader & Phone</th>
                  <th>GitHub</th>
                  <th>Deck</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((t) => {
                  const git = safeUrl(t.submission?.gitRepoUrl || "");
                  const ppt = safeUrl(t.submission?.presentationUrl || "");
                  return (
                    <tr key={t.id}>
                      <td className="accent">{t.id}</td>
                      <td>
                        <strong style={{ color: "#f8f7ff" }}>{t.name}</strong>
                      </td>
                      <td>{t.challenge?.name || "Unassigned"}</td>
                      <td>
                        {t.trackRevealed ? (
                          <span className="final-badge-ok">Revealed</span>
                        ) : (
                          <span className="pill">Sealed</span>
                        )}
                      </td>
                      <td>
                        {t.leaderName}
                        <small>{t.leaderPhone}</small>
                      </td>
                      <td>
                        {git ? (
                          <a
                            href={git}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-link"
                          >
                            Repo <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="muted">Pending</span>
                        )}
                      </td>
                      <td>
                        {ppt ? (
                          <a
                            href={ppt}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-link"
                          >
                            Deck <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span className="muted">Pending</span>
                        )}
                      </td>
                      <td>
                        <span className="pill">
                          {t.submission?.status || "NOT STARTED"}
                        </span>
                      </td>
                      <td>
                        {t.submission?.avgScore !== null &&
                        t.submission?.avgScore !== undefined
                          ? `${t.submission.avgScore} pts`
                          : "—"}
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="small-button"
                            onClick={() => setEditing(t)}
                          >
                            <Edit3 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            className="small-button danger"
                            onClick={() => deleteTeam(t.id, t.name)}
                            aria-label={`Delete ${t.name}`}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paged.length === 0 && (
                  <tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: 36 }}>
                      No matching teams found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {view === "rosters" && (
          <div className="final-cards-grid">
            {paged.map((t) => (
              <div className="final-admin-card" key={t.id}>
                <div className="final-link-head">
                  <span className="accent">{t.id}</span>
                  <span className="pill">
                    {t.challenge?.name || "Unassigned"}
                  </span>
                </div>
                <div className="final-link-head" style={{ marginTop: 10 }}>
                  <strong>{t.name}</strong>
                  <button
                    type="button"
                    className="small-button"
                    onClick={() => setEditing(t)}
                  >
                    <Edit3 size={12} /> Edit
                  </button>
                </div>
                <small className="muted">
                  Lead: {t.leaderName} ({t.leaderPhone})
                </small>
                <div className="final-member-list">
                  {t.members.map((m) => (
                    <div key={m.id} className="final-member-row">
                      <span>
                        {m.isLeader ? "★ " : "• "}
                        {m.name}
                      </span>
                      <span className="pill">
                        {m.isLeader ? "Lead" : "Member"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {view === "submissions" && (
          <div className="final-cards-grid two">
            {paged
              .filter(
                (t) =>
                  t.submission?.gitRepoUrl || t.submission?.presentationUrl,
              )
              .map((t) => {
                const git = safeUrl(t.submission?.gitRepoUrl || "");
                const ppt = safeUrl(t.submission?.presentationUrl || "");
                return (
                  <div className="final-admin-card" key={t.id}>
                    <div className="final-link-head">
                      <span>
                        <strong className="accent">{t.id}</strong> · {t.name}
                      </span>
                      <span className="pill">{t.submission?.status}</span>
                    </div>
                    <small className="muted">
                      Track: {t.challenge?.name || "Unassigned"}
                    </small>
                    <div className="final-sub-links">
                      {git && (
                        <a
                          href={git}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-link"
                        >
                          <Github size={13} /> {git}
                        </a>
                      )}
                      {ppt && (
                        <a
                          href={ppt}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-link"
                        >
                          <FileText size={13} /> {ppt}
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </section>

      {(editing || creating) && (
        <TeamEditModal
          team={editing}
          suggestedId={suggestedId}
          challenges={challenges}
          onClose={() => {
            setEditing(null);
            setCreating(false);
          }}
          onSaved={(nextTeams, msg) => {
            setTeams(nextTeams);
            setEditing(null);
            setCreating(false);
            setMessage(msg);
          }}
          onDelete={deleteTeam}
          setError={setError}
        />
      )}
    </div>
  );
}

function BulkImportPanel({
  onImported,
  onClose,
  setError,
}: {
  onImported: (teams: FinalTeam[], count: number) => void;
  onClose: () => void;
  setError: (s: string) => void;
}) {
  const [rawText, setRawText] = useState("");
  const [preview, setPreview] = useState<ImportRow[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      setRawText(content);
      try {
        setPreview(parseImportText(content));
      } catch (ex) {
        setError((ex as Error).message);
      }
    };
    reader.readAsText(file);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const rows = preview.length ? preview : parseImportText(rawText);
      if (!rows.length)
        throw new Error("No valid team rows detected. Check your format.");
      const res = await api("final/admin/import", { teams: rows });
      onImported(res.teams || [], rows.length);
    } catch (ex) {
      setError((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel final-import-panel">
      <div className="panel-heading">
        <div>
          <span className="mini-label">BULK ROSTER INGESTION</span>
          <h3 style={{ marginTop: 6 }}>
            Import CSV / TSV / Sheets (10-Column Format)
          </h3>
        </div>
        <button type="button" className="small-button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="action-row" style={{ marginTop: 0, marginBottom: 14 }}>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,.txt,.json"
          hidden
          onChange={handleFile}
        />
        <button
          type="button"
          className="small-button"
          onClick={() => fileRef.current?.click()}
        >
          <UploadCloud size={14} /> Choose CSV / TSV File
        </button>
        <span className="muted" style={{ fontSize: 12 }}>
          Columns: Sno · Team ID · Team Name · Size · Leader · Phone · Member 1–4
        </span>
      </div>
      <form onSubmit={submit}>
        <label className="field">
          <span>Paste rows or JSON</span>
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              try {
                setPreview(parseImportText(e.target.value));
              } catch {
                setPreview([]);
              }
            }}
            placeholder={
              "1\tTRV-2026-001\tASTRANOVA\t4\tTeam Lead\t9876543210\tMember 1\tMember 2\tMember 3"
            }
          />
        </label>
        <div className="action-row">
          <span className="muted" style={{ fontSize: 12 }}>
            {preview.length
              ? `${preview.length} team rows ready to import`
              : "Paste rows above to preview count"}
          </span>
          <button
            type="submit"
            disabled={busy}
            className="button primary"
            style={{ marginLeft: "auto" }}
          >
            {busy ? "Importing..." : "Import Teams"}
          </button>
        </div>
      </form>
    </section>
  );
}

function TeamEditModal({
  team,
  suggestedId,
  challenges,
  onClose,
  onSaved,
  onDelete,
  setError,
}: {
  team: FinalTeam | null;
  suggestedId: string;
  challenges: ChallengeData[];
  onClose: () => void;
  onSaved: (teams: FinalTeam[], message: string) => void;
  onDelete: (teamId: string, name: string) => void;
  setError: (s: string) => void;
}) {
  const isNew = !team;
  const [id, setId] = useState(team?.id || suggestedId);
  const [name, setName] = useState(team?.name || "");
  const [passcode, setPasscode] = useState(team?.passcode || "");
  const [challengeId, setChallengeId] = useState(team?.challengeId || "");
  const [trackRevealed, setTrackRevealed] = useState(
    Boolean(team?.trackRevealed),
  );
  const [leaderName, setLeaderName] = useState(team?.leaderName || "");
  const [leaderPhone, setLeaderPhone] = useState(team?.leaderPhone || "");
  const [status, setStatus] = useState(team?.submission?.status || "DRAFT");
  const [gitRepoUrl, setGitRepoUrl] = useState(
    team?.submission?.gitRepoUrl || "",
  );
  const [presentationUrl, setPresentationUrl] = useState(
    team?.submission?.presentationUrl || "",
  );
  const [demoVideoUrl, setDemoVideoUrl] = useState(
    team?.submission?.demoVideoUrl || "",
  );
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("final/admin/team/save", {
        id,
        name,
        passcode: passcode || undefined,
        challengeId: challengeId || null,
        trackRevealed,
        leaderName,
        leaderPhone,
        status,
        gitRepoUrl,
        presentationUrl,
        demoVideoUrl,
        isNew,
      });
      onSaved(
        res.teams || [],
        isNew ? `Created team ${id}.` : `Updated team ${id}.`,
      );
    } catch (ex) {
      setError((ex as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="final-modal-backdrop" role="dialog" aria-modal="true">
      <div className="panel final-modal">
        <div className="panel-heading">
          <h3>{isNew ? "Add Final Portal Team" : `Edit Team · ${team.id}`}</h3>
          <button type="button" className="small-button" onClick={onClose}>
            Close
          </button>
        </div>

        <form onSubmit={save}>
          <div className="form-grid">
            <label className="field">
              <span>Team ID</span>
              <input
                required
                disabled={!isNew}
                value={id}
                onChange={(e) => setId(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Team Name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Leader Name</span>
              <input
                required
                value={leaderName}
                onChange={(e) => setLeaderName(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Leader Phone</span>
              <input
                required
                value={leaderPhone}
                onChange={(e) => setLeaderPhone(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Team Passcode (Optional)</span>
              <input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Defaults to leader phone"
              />
            </label>
            <label className="field">
              <span>Assigned Challenge</span>
              <select
                value={challengeId}
                onChange={(e) => setChallengeId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {challenges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.subtitle}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Submission Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="DRAFT">DRAFT</option>
                <option value="SUBMITTED">SUBMITTED</option>
                <option value="LOCKED">LOCKED</option>
                <option value="UNDER REVIEW">UNDER REVIEW</option>
                <option value="FINALIST">FINALIST</option>
                <option value="WINNER">WINNER</option>
              </select>
            </label>
            <label className="field">
              <span>Signal Reveal State</span>
              <select
                value={trackRevealed ? "1" : "0"}
                onChange={(e) => setTrackRevealed(e.target.value === "1")}
              >
                <option value="0">Sealed (Unrevealed)</option>
                <option value="1">Revealed</option>
              </select>
            </label>
          </div>

          <label className="field">
            <span>GitHub Repository URL</span>
            <input
              type="url"
              value={gitRepoUrl}
              onChange={(e) => setGitRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </label>
          <div className="form-grid">
            <label className="field">
              <span>Presentation Link</span>
              <input
                type="url"
                value={presentationUrl}
                onChange={(e) => setPresentationUrl(e.target.value)}
                placeholder="https://docs.google.com/..."
              />
            </label>
            <label className="field">
              <span>Demo Video URL</span>
              <input
                type="url"
                value={demoVideoUrl}
                onChange={(e) => setDemoVideoUrl(e.target.value)}
                placeholder="https://..."
              />
            </label>
          </div>

          <div className="action-row">
            {!isNew && (
              <button
                type="button"
                className="small-button danger"
                onClick={() => onDelete(team.id, team.name)}
              >
                <Trash2 size={13} /> Delete Team
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="button primary"
              style={{ marginLeft: "auto" }}
            >
              {busy ? "Saving..." : isNew ? "Create Team" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
