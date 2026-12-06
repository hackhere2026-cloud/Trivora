"use client";
import Link from "next/link";
import { OrganizerLogo } from "./organizer-logo";
import { Wordmark } from "./wordmark";
import { REGISTRATION_URL } from "@/lib/registration";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Menu,
  X,
  Plus,
  Minus,
  ArrowDown,
  Check,
  LoaderCircle,
} from "lucide-react";
export { ArrowUpRight, ArrowRight, ArrowDown, Check };
export function Button({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
}) {
  if (href === "/register")
    return (
      <a
        className={"button " + (secondary ? "secondary" : "primary")}
        href={REGISTRATION_URL}
      >
        {children}
        <ArrowUpRight size={17} />
      </a>
    );
  if (href.startsWith("#"))
    return (
      <a
        className={"button " + (secondary ? "secondary" : "primary")}
        href={href}
      >
        {children}
        <ArrowUpRight size={17} />
      </a>
    );
  return (
    <Link
      className={"button " + (secondary ? "secondary" : "primary")}
      href={href}
    >
      {children}
      <ArrowUpRight size={17} />
    </Link>
  );
}
export function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="eyebrow">
      <span className="cross">+</span>
      {children}
    </div>
  );
}
export function Header() {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{ name: string } | null>(null);
  useEffect(() => {
    setReady(true);
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => {});
  }, []);
  return (
    <header className="site-header">
      <div className="header-brands">
        <Link href="/" className="brand" aria-label="TRIVORA home">
          <Wordmark />
        </Link>
        <span className="header-organizer" aria-label="Presented by HackHere">
          <OrganizerLogo />
        </span>
      </div>
      <nav
        className={open ? "main-nav open" : "main-nav"}
        aria-label="Main navigation"
      >
        {[
          ["About", "/about"],
          ["Challenges", "/challenges"],
          ["Timeline", "/timeline"],
          ["Rewards", "/rewards"],
          ["Sponsors", "/sponsors"],
          ["FAQ", "/faq"],
        ].map(([label, href]) => (
          <Link onClick={() => setOpen(false)} key={label} href={href}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="nav-actions">
        {user && (
          <Link className="login-link" href="/profile">
            Profile
          </Link>
        )}
        <Link className="nav-final" href="/final">
          Final Portal <ArrowUpRight size={14} />
        </Link>
        <Link
          className="nav-register"
          href={user ? "/dashboard" : REGISTRATION_URL}
        >
          {user ? "Dashboard" : "Register"} <ArrowUpRight size={14} />
        </Link>
        <button
          className="menu-button"
          disabled={!ready}
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
export function Footer({
  socials = [],
}: { socials?: { label: string; url: string }[] } = {}) {
  return (
    <footer>
      <div className="footer-top">
        <div>
          <Link className="brand" href="/">
            <Wordmark />
          </Link>
          <p>Build intelligent. Scale limitless.</p>
          <span className="muted organizer-credit">
            Presented by <OrganizerLogo />
          </span>
          <div className="action-row">
            {socials
              .filter((s) => /^https:\/\//.test(s.url))
              .map((s) => (
                <a
                  className="text-link"
                  key={s.url}
                  href={s.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  {s.label} ↗
                </a>
              ))}
          </div>
        </div>
        <div className="footer-links">
          {[
            "About",
            "Challenges",
            "Timeline",
            "Rewards",
            "Mentors",
            "Judges",
            "Sponsors",
            "FAQ",
            "Register",
          ].map((x) => (
            <Link
              href={x === "Register" ? REGISTRATION_URL : "/" + x.toLowerCase()}
              key={x}
            >
              {x}
            </Link>
          ))}
        </div>
        <div className="footer-note">
          <span className="status-dot" /> HUMAN AMBITION.
          <br /> MACHINE INTELLIGENCE.
          <br /> LIMITLESS POSSIBILITY.
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 TRIVORA. All rights reserved.</span>
        <div>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/code-of-conduct">Code of Conduct</Link>
        </div>
        <span>BUILT FOR WHAT’S NEXT ↗</span>
      </div>
    </footer>
  );
}
export function Countdown({
  date,
  compact = false,
}: {
  date: string;
  compact?: boolean;
}) {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const tick = () =>
      setRemaining(Math.max(0, new Date(date).getTime() - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [date]);
  const secs = remaining === null ? null : Math.floor(remaining / 1000);
  const units =
    secs === null
      ? ["--", "--", "--", "--"]
      : [
          Math.floor(secs / 86400),
          Math.floor(secs / 3600) % 24,
          Math.floor(secs / 60) % 60,
          secs % 60,
        ].map((x) => String(x).padStart(2, "0"));
  return (
    <div className={"countdown " + (compact ? "compact" : "")}>
      <span className="countdown-label">
        <span className="status-dot" /> TRIVORA 2026 STARTS IN
      </span>
      <div className="countdown-values" aria-label="Time until TRIVORA">
        {units.map((v, i) => (
          <div key={i}>
            <strong>{v}</strong>
            <small>{["DAYS", "HOURS", "MINUTES", "SECONDS"][i]}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
export function FAQList({
  items,
}: {
  items: { title: string; data: Record<string, unknown> }[];
}) {
  const [active, setActive] = useState<number | null>(0);
  return (
    <div className="faq-list">
      {items.map((q, i) => (
        <div className={"faq-item " + (active === i ? "active" : "")} key={i}>
          <button
            onClick={() => setActive(active === i ? null : i)}
            aria-expanded={active === i}
            aria-controls={"faq-answer-" + i}
          >
            <span className="faq-number">{String(i + 1).padStart(2, "0")}</span>
            <span>{q.title}</span>
            {active === i ? <Minus size={18} /> : <Plus size={18} />}
          </button>
          <div id={"faq-answer-" + i} hidden={active !== i}>
            <p>{String(q.data.answer || "Details coming soon.")}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">✳</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Busy() {
  return (
    <div className="busy">
      <LoaderCircle className="spin" size={22} />
      <span>Loading your workspace…</span>
    </div>
  );
}
export function Notice({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  return message ? (
    <div
      className={"notice " + (error ? "error" : "")}
      role={error ? "alert" : "status"}
    >
      {message}
    </div>
  ) : null;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api(path: string, data?: unknown): Promise<any> {
  const res = await fetch("/api/" + path, {
    method: data === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: data === undefined ? {} : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await res.text();
  let result: Record<string, unknown> = {};
  if (text) {
    try {
      result = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!res.ok) {
        throw Error(`Server error (${res.status}). Please try again.`);
      }
      throw Error("Unexpected server response. Please try again.");
    }
  }
  if (!res.ok)
    throw Error(
      typeof result.error === "string"
        ? result.error
        : `Request failed (${res.status}). Please try again.`,
    );
  return result;
}
