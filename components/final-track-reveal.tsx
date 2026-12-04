"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Cloud,
  Layers,
  Sparkles,
  Terminal,
} from "lucide-react";
import { ChallengeData, criteria } from "@/lib/content";

type Props = {
  teamId: string;
  challenge: ChallengeData | null;
  challenges: ChallengeData[];
  revealed: boolean;
  onReveal: (challengeId?: string) => Promise<void>;
  disabled?: boolean;
};

const STEPS = [
  "SYNCHRONIZING WITH TRIVORA CORE...",
  "RESOLVING TRACK PARAMETERS...",
  "DECRYPTING CHALLENGE BRIEF...",
  "CHALLENGE CONFIRMED",
];

function playTone() {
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
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(720, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Audio feedback is optional.
  }
}

export function FinalTrackReveal({
  teamId,
  challenge,
  challenges,
  revealed,
  onReveal,
  disabled = false,
}: Props) {
  const [collapsing, setCollapsing] = useState(false);
  const [pickedNode, setPickedNode] = useState<"ALPHA" | "BETA" | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const resolved = challenge || challenges[0] || null;
  const details = (resolved?.details || {}) as Record<string, unknown>;

  async function triggerCollapse(node: "ALPHA" | "BETA") {
    if (collapsing || revealed || disabled) return;
    setPickedNode(node);
    setCollapsing(true);
    setStepIndex(0);
    playTone();

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stepMs = reduced ? 60 : 320;

    for (let i = 1; i < STEPS.length; i++) {
      await new Promise((r) => setTimeout(r, stepMs));
      setStepIndex(i);
    }

    try {
      await onReveal(resolved?.id);
    } finally {
      setCollapsing(false);
    }
  }

  if (!revealed) {
    return (
      <section className="panel final-reveal-panel">
        <div className="panel-heading">
          <div>
            <span className="mini-label">
              02 // CHALLENGE SIGNAL COLLAPSE · {teamId}
            </span>
            <h3 style={{ marginTop: 8 }}>
              Reveal your official TRIVORA challenge brief
            </h3>
          </div>
          <span className="pill">
            {collapsing ? "DECRYPTING" : "UNREVEALED STATE"}
          </span>
        </div>
        <p className="muted" style={{ maxWidth: 680 }}>
          {resolved
            ? "Your team’s assigned track is held in a sealed signal state. Select either computational node below to collapse and unlock your official problem statement, AI & Cloud criteria, and evaluation rubric."
            : "Your organizer has not assigned a track yet. Select a node below to initialize your challenge brief."}
        </p>

        {collapsing ? (
          <div className="final-decrypt-stage" role="status">
            <Terminal size={22} className="accent" />
            <strong>
              NODE {pickedNode} · {STEPS[stepIndex]}
            </strong>
            <div className="final-decrypt-bar">
              <span
                style={{
                  width: `${((stepIndex + 1) / STEPS.length) * 100}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <div className="final-node-grid">
            {(["ALPHA", "BETA"] as const).map((node, idx) => (
              <button
                key={node}
                type="button"
                disabled={disabled}
                onClick={() => triggerCollapse(node)}
                className="final-node-card"
              >
                <div className="card-top">
                  <span>NODE // 0{idx + 1}</span>
                  <Sparkles size={16} />
                </div>
                <div className="final-node-icon">
                  {idx === 0 ? <Cpu size={24} /> : <Cloud size={24} />}
                </div>
                <strong>SIGNAL // {node}</strong>
                <p>
                  {idx === 0
                    ? "Collapse primary AI × Cloud synthesis node to inspect your assigned track."
                    : "Collapse distributed frontier node to decrypt your challenge brief."}
                </p>
                <span className="final-node-cta">
                  Unlock brief <ArrowUpRight size={14} />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="panel final-reveal-panel revealed">
      <div className="panel-heading">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="final-badge-ok">
            <CheckCircle2 size={14} /> CHALLENGE REVEALED
          </span>
          {resolved && (
            <span className="pill">
              {resolved.category} / {resolved.difficulty}
            </span>
          )}
        </div>
        {resolved && (
          <Link href={"/challenges/" + resolved.id}>Full track brief ↗</Link>
        )}
      </div>

      {resolved ? (
        <>
          <div className="final-track-head">
            <div>
              <span className="mini-label">
                TRV / {String(details.number || "01").padStart(2, "0")}
              </span>
              <h2>{resolved.name}</h2>
              <p className="final-track-subtitle">{resolved.subtitle}</p>
            </div>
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
              <p>{String(details.outcome || "Working prototype & live demo.")}</p>
            </div>
            <div className="final-brief-card">
              <span className="mini-label">
                <Cpu size={13} /> AI REQUIREMENTS
              </span>
              <p>{String(details.ai || "Meaningful generative AI integration.")}</p>
            </div>
            <div className="final-brief-card">
              <span className="mini-label">
                <Cloud size={13} /> CLOUD REQUIREMENTS
              </span>
              <p>{String(details.cloud || "Scalable cloud deployment.")}</p>
            </div>
          </div>

          <div className="final-rubric-strip">
            <span className="mini-label">EVALUATION RUBRIC (100 PTS)</span>
            <div className="final-rubric-pills">
              {criteria.map(([label, pts]) => (
                <span key={label} className="pill">
                  {label} · {pts}
                </span>
              ))}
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
