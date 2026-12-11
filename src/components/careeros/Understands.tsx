import { useEffect, useRef, useState, type ComponentType } from "react";
import { Briefcase, FolderGit2, GraduationCap, Lightbulb, Sparkles, Target } from "lucide-react";
import { Reveal, SectionHeading } from "./Reveal";
import { DemoBadge } from "./demo";

type Status = "confirmed" | "preference" | "review";
type Facet = {
  label: string;
  value: string;
  detail: string;
  source: string;
  status: Status;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
};

/* The same sample student persona as the hero graph, so the page tells one story. */
const LEFT: Facet[] = [
  {
    label: "Skills",
    value: "36 confirmed",
    detail: "Python, FastAPI, PyTorch, LangGraph, React",
    source: "Résumé + your edits",
    status: "confirmed",
    icon: Sparkles,
  },
  {
    label: "Projects",
    value: "4 projects",
    detail: "2 with live demos, each linked to its technologies",
    source: "Résumé",
    status: "confirmed",
    icon: FolderGit2,
  },
  {
    label: "Experience",
    value: "2 internships",
    detail: "About 7 months of dated, verifiable work",
    source: "Résumé",
    status: "confirmed",
    icon: Briefcase,
  },
];
const RIGHT: Facet[] = [
  {
    label: "Education",
    value: "B.Tech",
    detail: "Computer Engineering · expected 2027",
    source: "Résumé",
    status: "confirmed",
    icon: GraduationCap,
  },
  {
    label: "Goals",
    value: "AI Engineer",
    detail: "Bengaluru or remote, internship or entry level",
    source: "You set this",
    status: "preference",
    icon: Target,
  },
  {
    label: "Interests",
    value: "3 themes",
    detail: "LLM agents, retrieval, developer tooling",
    source: "Read from your objective",
    status: "review",
    icon: Lightbulb,
  },
];
const STATUS: Record<Status, string> = {
  confirmed: "Confirmed",
  preference: "Preference",
  review: "Inferred · review",
};
const COMPLETE = 92;

type Path = { id: string; d: string; side: "l" | "r" };

function FacetCard({
  facet,
  side,
  active,
  onActive,
  cardRef,
}: {
  facet: Facet;
  side: "l" | "r";
  active: boolean;
  onActive: (label: string | null) => void;
  cardRef: (el: HTMLElement | null) => void;
}) {
  const Icon = facet.icon;
  return (
    <article
      ref={cardRef}
      tabIndex={0}
      className={`pg-card is-${side} ${active ? "is-active" : ""}`}
      onPointerEnter={() => onActive(facet.label)}
      onPointerLeave={() => onActive(null)}
      onFocus={() => onActive(facet.label)}
      onBlur={() => onActive(null)}
      aria-label={`${facet.label}: ${facet.value}. ${facet.detail}. Source: ${facet.source}. ${STATUS[facet.status]}.`}
    >
      <div className="pg-card-head">
        <span className="pg-card-icon" aria-hidden="true">
          <Icon size={15} strokeWidth={1.7} />
        </span>
        <strong>{facet.label}</strong>
        <span className="pg-card-value">{facet.value}</span>
      </div>
      <p className="pg-card-detail">{facet.detail}</p>
      <div className="pg-card-foot">
        <span>{facet.source}</span>
        <span className={`pg-status is-${facet.status}`}>{STATUS[facet.status]}</span>
      </div>
    </article>
  );
}

/** Section 03 — The career constellation: one profile, six connected facets. */
export function Understands() {
  const [active, setActive] = useState<string | null>(null);
  const [paths, setPaths] = useState<Path[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());

  // Connectors are measured from the real layout, so they always meet the cards.
  useEffect(() => {
    const measure = () => {
      const root = stage.current;
      const centre = hub.current;
      if (!root || !centre) return;
      const r = root.getBoundingClientRect();
      setBox({ w: r.width, h: r.height });
      if (window.matchMedia("(max-width: 899px)").matches) {
        setPaths([]);
        return;
      }
      const h = centre.getBoundingClientRect();
      const cx = h.left + h.width / 2 - r.left;
      const cy = h.top + h.height / 2 - r.top;
      const radius = h.width / 2;
      const next: Path[] = [];
      for (const [id, el] of cards.current) {
        const c = el.getBoundingClientRect();
        const side = c.left + c.width / 2 - r.left < cx ? "l" : "r";
        const x2 = side === "l" ? c.right - r.left : c.left - r.left;
        const y2 = c.top + c.height / 2 - r.top;
        const angle = Math.atan2(y2 - cy, x2 - cx);
        const x1 = cx + Math.cos(angle) * (radius + 6);
        const y1 = cy + Math.sin(angle) * (radius + 6);
        const mid = (x1 + x2) / 2;
        next.push({ id, side, d: `M${x2} ${y2} C${mid} ${y2}, ${mid} ${y1}, ${x1} ${y1}` });
      }
      setPaths(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, []);

  const card = (facet: Facet, side: "l" | "r") => (
    <FacetCard
      key={facet.label}
      facet={facet}
      side={side}
      active={active === facet.label}
      onActive={setActive}
      cardRef={(el) => {
        if (el) cards.current.set(facet.label, el);
        else cards.current.delete(facet.label);
      }}
    />
  );

  return (
    <section id="understands" aria-labelledby="understands-title" className="section-y relative">
      <div className="shell">
        <SectionHeading
          index="03"
          eyebrow="The career constellation"
          title={
            <span id="understands-title">
              More than a résumé.
              <br />
              <span className="italic text-muted-foreground">A complete picture.</span>
            </span>
          }
          subtitle="Résumé, skills, goals, opportunities and applications stop being separate documents and become one connected structure the system can reason over."
        />

        <Reveal delay={120}>
          <div className="surface pg relative mx-auto mt-16 w-full max-w-5xl overflow-hidden">
            <div className="pg-glow" aria-hidden="true" />
            <div ref={stage} className="pg-stage">
              {box.w > 0 && (
                <svg
                  className="pg-lines"
                  width={box.w}
                  height={box.h}
                  viewBox={`0 0 ${box.w} ${box.h}`}
                  aria-hidden="true"
                >
                  {paths.map((p) => (
                    <path
                      key={p.id}
                      d={p.d}
                      className={`pg-line ${active === p.id ? "is-active" : ""} ${active && active !== p.id ? "is-dim" : ""}`}
                    />
                  ))}
                </svg>
              )}

              <div className="pg-col">{LEFT.map((f) => card(f, "l"))}</div>

              <div
                ref={hub}
                className="pg-hub"
                aria-label={`Sample profile, ${COMPLETE}% complete`}
              >
                <svg viewBox="0 0 120 120" className="pg-ring" aria-hidden="true">
                  <circle cx="60" cy="60" r="54" className="pg-ring-track" />
                  <circle
                    cx="60"
                    cy="60"
                    r="54"
                    className="pg-ring-value"
                    pathLength={100}
                    strokeDasharray={`${COMPLETE} 100`}
                  />
                </svg>
                <div className="pg-hub-inner">
                  <span className="pg-initials">RS</span>
                  <span className="pg-hub-pct">{COMPLETE}%</span>
                  <span className="pg-hub-label">Profile complete</span>
                </div>
              </div>

              <div className="pg-col">{RIGHT.map((f) => card(f, "r"))}</div>
            </div>

            <div className="pg-foot">
              <p>
                {active
                  ? `${active}: everything here traces back to a source you can open and correct.`
                  : "Hover, tap or focus a facet to trace how it connects to your profile."}
              </p>
              <DemoBadge label="Sample profile" />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
