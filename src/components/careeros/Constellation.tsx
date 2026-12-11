import { useEffect, useRef, useState, type ComponentType } from "react";
import { Briefcase, Compass, FolderGit2, Send, Sparkles, Target } from "lucide-react";
import { DemoBadge, usePrefersReducedMotion } from "./demo";

/*
 * Career graph — a hexagon of the six things Ascendra reasons over, wired to
 * "you" at the core. Geometry lives in one 0–100 coordinate space shared by
 * the SVG (lines, honeycomb, pulses) and the HTML overlay (nodes, labels), so
 * everything stays aligned at any size. Labels sit on solid pills, so no line
 * ever runs through text.
 */
type Node = {
  label: string;
  metric: string;
  detail: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
};

const NODES: Node[] = [
  {
    label: "Skills",
    metric: "36 confirmed",
    detail:
      "Read from your resume and confirmed by you. Rarer skills weigh more in every fit score.",
    icon: Sparkles,
  },
  {
    label: "Projects",
    metric: "4 projects",
    detail: "Matched to job responsibilities and reordered for each tailored resume.",
    icon: FolderGit2,
  },
  {
    label: "Experience",
    metric: "2 roles",
    detail: "Dated work sets the experience part of a match. Nothing is invented.",
    icon: Briefcase,
  },
  {
    label: "Goals",
    metric: "AI Engineer",
    detail: "Preferred roles and places steer the ranking toward where you want to go.",
    icon: Target,
  },
  {
    label: "Opportunities",
    metric: "1,034 ranked",
    detail: "Every listing is scored on evidence. Open any score to see exactly why.",
    icon: Compass,
  },
  {
    label: "Applications",
    metric: "3 in progress",
    detail: "Prepared through MCP, reviewed by you, then tracked through to the offer.",
    icon: Send,
  },
];

const C = 50;
const R = 35; // node ring radius in viewBox units
// The core hexagon is 19 units wide (19cqw in CSS); a pointy-top hexagon's
// circumradius is width / sqrt(3).
const CORE_W = 19;
const CORE_R = CORE_W / Math.sqrt(3);
// Pointy-top hexagon: Skills at the top, Goals at the bottom.
const POINTS = NODES.map((_, i) => {
  const a = ((-90 + i * 60) * Math.PI) / 180;
  return { x: +(C + R * Math.cos(a)).toFixed(3), y: +(C + R * Math.sin(a)).toFixed(3) };
});
const hexPath = (r: number, cx = C, cy = C, rot = -90) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = ((rot + i * 60) * Math.PI) / 180;
    return `${i ? "L" : "M"}${(cx + r * Math.cos(a)).toFixed(3)} ${(cy + r * Math.sin(a)).toFixed(3)}`;
  }).join(" ") + " Z";

/* Faint honeycomb backdrop (flat-top cells), deterministic for SSR. */
const HONEY = (() => {
  const cells: string[] = [];
  const s = 4.2; // cell radius
  const w = s * 1.5;
  const h = s * Math.sqrt(3);
  for (let col = -1; col * w < 104; col++) {
    for (let row = -1; row * h < 104; row++) {
      const x = col * w;
      const y = row * h + (col % 2 ? h / 2 : 0);
      if (Math.hypot(x - C, y - C) < 47) cells.push(hexPath(s * 0.92, x, y, 0));
    }
  }
  return cells.join(" ");
})();

export function Constellation() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  // SMIL pulses render only after mount (and never with reduced motion).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (reduced || paused) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % NODES.length), 3200);
    return () => window.clearInterval(id);
  }, [reduced, paused]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || reduced) return;
    let raf = 0;
    let next = { x: 0, y: 0 };
    const apply = () => {
      raf = 0;
      setTilt(next);
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const px = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
      const py = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
      next = { x: px, y: py };
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const node = NODES[active]!;
  const Icon = node.icon;

  return (
    <div className="cg" aria-hidden="true">
      <div
        ref={wrapRef}
        className="cg-stage"
        onPointerLeave={() => setPaused(false)}
        style={{ perspective: "1200px" }}
      >
        <div className="cg-bloom" />
        <div
          className="cg-plane"
          style={{ transform: `rotateX(${-tilt.y * 8}deg) rotateY(${tilt.x * 10}deg)` }}
        >
          <svg viewBox="0 0 100 100" className="cg-svg">
            <defs>
              <radialGradient id="cg-fade" cx="50%" cy="50%" r="50%">
                <stop offset="0.35" stopColor="#fff" stopOpacity="1" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              <mask id="cg-honey-mask">
                <rect width="100" height="100" fill="url(#cg-fade)" />
              </mask>
              {/* userSpaceOnUse: vertical spokes have a zero-width bounding box, which
                  would make an objectBoundingBox gradient paint nothing. */}
              <linearGradient
                id="cg-spoke"
                gradientUnits="userSpaceOnUse"
                x1="15"
                y1="15"
                x2="85"
                y2="85"
              >
                <stop offset="0" stopColor="var(--rose-gold)" />
                <stop offset="1" stopColor="var(--rose)" />
              </linearGradient>
            </defs>
            <path d={HONEY} className="cg-honey" mask="url(#cg-honey-mask)" />
            <path d={hexPath(R + 9)} className="cg-ring cg-ring-outer" />
            <path d={hexPath(R)} className="cg-ring" />
            {/* Bezel that hugs the YOU core (core circumradius = CORE_R). */}
            <path d={hexPath(CORE_R + 2.6)} className="cg-ring cg-ring-inner" />
            {POINTS.map((p, i) => (
              <line
                key={NODES[i]!.label}
                x1={C}
                y1={C}
                x2={p.x}
                y2={p.y}
                className={`cg-spoke ${i === active ? "is-active" : ""}`}
              />
            ))}
            {mounted &&
              !reduced &&
              POINTS.map((p, i) => (
                <circle key={`pulse-${i}`} r="0.75" className="cg-pulse">
                  <animateMotion
                    dur="2.8s"
                    begin={`${i * 0.47}s`}
                    repeatCount="indefinite"
                    path={`M${p.x} ${p.y} L${C} ${C}`}
                    keyPoints="0;1"
                    keyTimes="0;1"
                    calcMode="spline"
                    keySplines="0.4 0 0.2 1"
                  />
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0"
                    keyTimes="0;0.15;0.8;1"
                    dur="2.8s"
                    begin={`${i * 0.47}s`}
                    repeatCount="indefinite"
                  />
                </circle>
              ))}
          </svg>

          <div className="cg-core" style={{ left: "50%", top: "50%" }}>
            <span className="cg-core-halo" />
            <span className="cg-core-hex">
              <span className="cg-core-label">YOU</span>
            </span>
          </div>

          {NODES.map((n, i) => {
            const p = POINTS[i]!;
            const NodeIcon = n.icon;
            return (
              <div
                key={n.label}
                className={`cg-node ${i === active ? "is-active" : ""}`}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                onPointerEnter={() => {
                  setActive(i);
                  setPaused(true);
                }}
              >
                <span className="cg-hex">
                  <span className="cg-hex-inner">
                    <NodeIcon size={18} strokeWidth={1.6} />
                  </span>
                </span>
                <span className="cg-label">{n.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="cg-caption" key={node.label}>
        <span className="cg-caption-icon">
          <Icon size={16} strokeWidth={1.7} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="cg-caption-head">
            <strong>{node.label}</strong>
            <span>{node.metric}</span>
            <DemoBadge label="Sample" className="cg-caption-badge" />
          </p>
          <p className="cg-caption-text">{node.detail}</p>
        </div>
      </div>
    </div>
  );
}
