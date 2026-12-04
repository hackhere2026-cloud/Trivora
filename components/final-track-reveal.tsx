"use client";
import { useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Cloud,
  Download,
  Layers,
  Lock,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { ChallengeData } from "@/lib/content";

type Props = {
  teamId: string;
  challenge: ChallengeData | null;
  challenges: ChallengeData[];
  revealed: boolean;
  onReveal: (challengeId?: string) => Promise<void>;
  disabled?: boolean;
};

const JUGGLE_STEPS = [
  "JUGGLING CHALLENGE CARDS...",
  "VERIFYING TEAM ROSTER SIGNAL...",
  "MATCHING DATASET ASSIGNMENT...",
  "REVEALING OFFICIAL PROBLEM STATEMENT",
];

function playTone(freqStart: number, freqEnd: number, duration = 0.35) {
  try {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      freqEnd,
      ctx.currentTime + duration,
    );
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + duration + 0.08,
    );
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.08);
  } catch {
    // Audio feedback is optional.
  }
}

export function FinalTrackReveal({
  teamId,
  challenge,
  revealed,
  onReveal,
  disabled = false,
}: Props) {
  const [juggling, setJuggling] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const resolved = challenge || null;
  const details = (resolved?.details || {}) as Record<string, unknown>;

  async function triggerJuggleReveal() {
    if (juggling || revealed || disabled) return;
    setJuggling(true);
    setStepIndex(0);
    playTone(220, 520, 0.32);

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stepMs = reduced ? 60 : 540;

    for (let i = 1; i < JUGGLE_STEPS.length; i++) {
      await new Promise((r) => setTimeout(r, stepMs));
      setStepIndex(i);
    }

    if (!reduced) {
      await new Promise((r) => setTimeout(r, 340));
    }

    playTone(440, 880, 0.28);

    try {
      await onReveal();
    } finally {
      setJuggling(false);
    }
  }

  if (!revealed) {
    const progressPct = ((stepIndex + 1) / JUGGLE_STEPS.length) * 100;
    const cards = [
      {
        slot: "left" as const,
        indexLabel: "CARD // 01",
      },
      {
        slot: "right" as const,
        indexLabel: "CARD // 02",
      },
    ];

    return (
      <section className="panel final-reveal-panel">
        <div className="panel-heading">
          <div>
            <span className="mini-label">
              02 // TRIVORA CHALLENGE · {teamId}
            </span>
            <h3 style={{ marginTop: 8 }}>
              Reveal your official TRIVORA challenge
            </h3>
          </div>
          <span className="pill">
            {juggling ? "JUGGLING CARDS" : "SEALED ASSIGNMENT"}
          </span>
        </div>

        <p className="muted" style={{ maxWidth: 720 }}>
          Your challenge brief is sealed behind two mystery cards. Click{" "}
          <strong>Reveal</strong> below to juggle the cards and unlock the
          problem statement assigned to <strong>{teamId}</strong>.
        </p>

        <div className={"final-juggle-stage" + (juggling ? " is-juggling" : "")}>
          <div className="final-juggle-grid">
            {cards.map(({ slot, indexLabel }) => (
              <div
                key={slot}
                className={
                  "final-node-card final-juggle-card final-blind-card " +
                  (slot === "left"
                    ? "juggle-left node-alpha"
                    : "juggle-right node-beta") +
                  (juggling ? " active" : "")
                }
                aria-hidden="true"
              >
                <div className="card-top">
                  <span>{indexLabel}</span>
                  <span className="final-juggle-tag">
                    {juggling ? "SHUFFLING" : "SEALED"}
                  </span>
                </div>
                <div className="final-blind-center">
                  <div className="final-node-icon final-blind-emblem">
                    {juggling ? <Shuffle size={28} /> : <Lock size={28} />}
                  </div>
                  <div className="final-blind-bars">
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {juggling ? (
            <div className="final-decrypt-stage" role="status" aria-live="polite">
              <div className="final-juggle-status-row">
                <Shuffle size={18} className="accent final-spin-icon" />
                <strong>{JUGGLE_STEPS[stepIndex]}</strong>
              </div>
              <div className="final-decrypt-bar">
                <span style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          ) : (
            <div className="final-juggle-actions">
              <button
                type="button"
                className="cta primary final-reveal-big-btn"
                disabled={disabled}
                onClick={triggerJuggleReveal}
              >
                <Sparkles size={20} /> Reveal
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="panel final-reveal-panel revealed final-reveal-enter">
      <div className="panel-heading">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="final-badge-ok">
            <CheckCircle2 size={14} /> PROBLEM STATEMENT REVEALED
          </span>
        </div>
      </div>

      {resolved ? (
        <>
          <div className="final-track-head">
            <div>
              <span className="mini-label">
                ASSIGNED CHALLENGE · {teamId} · TRV /{" "}
                {String(details.number || "01").padStart(2, "0")}
              </span>
              <h2>{resolved.name}</h2>
              <p className="final-track-subtitle">{resolved.subtitle}</p>
            </div>
            {(resolved.id === "echo" || resolved.id === "sentinel") && (
              <a
                href={"/api/problem-statement/" + resolved.id}
                download={resolved.name + ".pdf"}
                className="cta primary final-pdf-download-btn"
              >
                <Download size={17} /> Download {resolved.name} PDF
              </a>
            )}
          </div>

          <div className="final-brief-grid">
            <div className="final-brief-card">
              <span className="mini-label">
                <Layers size={13} /> PROBLEM STATEMENT
              </span>
              <p>{String(details.problem || resolved.description)}</p>
            </div>
            <div className="final-brief-card">
              <span className="mini-label">
                <Sparkles size={13} /> EXPECTED OUTCOME
              </span>
              <p>
                {String(details.outcome || "Working prototype & live demo.")}
              </p>
            </div>
            <div className="final-brief-card">
              <span className="mini-label">
                <Cpu size={13} /> AI REQUIREMENTS
              </span>
              <p>
                {String(details.ai || "Meaningful generative AI integration.")}
              </p>
            </div>
            <div className="final-brief-card">
              <span className="mini-label">
                <Cloud size={13} /> CLOUD REQUIREMENTS
              </span>
              <p>{String(details.cloud || "Scalable cloud deployment.")}</p>
            </div>
          </div>
        </>
      ) : (
        <p className="muted">
          Challenge track assignment is pending from the organizers.
        </p>
      )}
    </section>
  );
}
