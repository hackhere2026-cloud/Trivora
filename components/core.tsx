"use client";
import { useEffect, useRef } from "react";
export default function Core() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    let frame = 0;
    let raf = 0;
    let visible = true;
    let width = 0,
      height = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      width = r.width;
      height = r.height;
      const d = Math.min(devicePixelRatio, 2);
      canvas.width = width * d;
      canvas.height = height * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    observer.observe(canvas);
    const nodes = Array.from({ length: 140 }, (_, i) => {
      const y = 1 - (2 * i) / 139;
      const radius = Math.sqrt(1 - y * y);
      const a = i * 2.399963;
      return { x: Math.cos(a) * radius, y, z: Math.sin(a) * radius };
    });
    const draw = () => {
      if (visible) {
        ctx.clearRect(0, 0, width, height);
        const t = reduced ? 0 : frame * 0.002;
        const cx = width * 0.52,
          cy = height * 0.49,
          r = Math.min(width, height) * 0.255;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.8);
        glow.addColorStop(0, "rgba(124,58,237,.22)");
        glow.addColorStop(0.5, "rgba(124,58,237,.1)");
        glow.addColorStop(1, "rgba(24,21,43,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        const points = nodes.map((n) => {
          const x = n.x * Math.cos(t) - n.z * Math.sin(t),
            z = n.x * Math.sin(t) + n.z * Math.cos(t);
          const yy = n.y * Math.cos(0.3) - z * Math.sin(0.3),
            zz = n.y * Math.sin(0.3) + z * Math.cos(0.3);
          return {
            x: cx + x * r * (1 + zz * 0.17),
            y: cy + yy * r * (1 + zz * 0.17),
            z: zz,
          };
        });
        for (let i = 0; i < points.length; i++) {
          const a = points[i];
          for (let j = i + 1; j < points.length; j++) {
            const b = points[j];
            const dist = Math.hypot(
              nodes[i].x - nodes[j].x,
              nodes[i].y - nodes[j].y,
              nodes[i].z - nodes[j].z,
            );
            if (dist < 0.43) {
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.strokeStyle = `rgba(${a.y > cy ? "232,62,140" : "167,139,250"},${0.12 + (a.z + 1) * 0.16})`;
              ctx.lineWidth = 0.65;
              ctx.stroke();
            }
          }
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.z > 0.3 ? 1.6 : 0.8, 0, Math.PI * 2);
          ctx.fillStyle = a.z > 0.3 ? "#F8F7FF" : "#77718A";
          ctx.fill();
        }
        for (let k = 0; k < 4; k++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-0.4 + k * 0.3);
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            r * (1.35 + k * 0.15),
            r * (0.33 + k * 0.12),
            0,
            0,
            Math.PI * 2,
          );
          ctx.strokeStyle =
            k === 1 ? "rgba(245,158,11,.35)" : "rgba(167,139,250,.23)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
          const angle = t * (k % 2 ? 1 : -1) + k * 1.8;
          ctx.beginPath();
          ctx.arc(
            Math.cos(angle) * r * (1.35 + k * 0.15),
            Math.sin(angle) * r * (0.33 + k * 0.12),
            2.5,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = k === 1 ? "#FF6B6B" : "#A78BFA";
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = 15;
          ctx.fill();
          ctx.restore();
        }
        for (let i = 0; i < 45; i++) {
          const x = (i * 173.17) % width,
            y = (i * 91.21 + frame * 0.05) % height;
          ctx.fillStyle = `rgba(184,179,201,${0.15 + (i % 4) * 0.1})`;
          ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, 1);
        }
        frame++;
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      observer.disconnect();
    };
  }, []);
  return (
    <div className="core-visual">
      <div className="core-grid" />
      <canvas
        ref={ref}
        aria-label="An orbital network of computational nodes forming an intelligent cloud"
        role="img"
      />
      <div className="core-label label-top">
        <span className="status-dot" /> INTELLIGENCE, CONNECTED
        <span>SYS. TRV / 2026</span>
      </div>
      <div className="core-label label-bottom">
        <span>
          NEURAL CORE <b>01</b>
        </span>
        <span>GEN AI × CLOUD INFRASTRUCTURE</span>
      </div>
      <div className="core-coordinate">
        23° 08′ N<br />
        COMPUTE WITHOUT LIMITS
      </div>
    </div>
  );
}
