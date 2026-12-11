import type { ReactNode } from "react";
import {
  ArrowRight,
  Ban,
  Check,
  Cloud,
  Cpu,
  FileText,
  Lock,
  LockOpen,
  Server,
  TriangleAlert,
  X,
} from "lucide-react";
import { GAP_WEIGHTS, LIMITS, MATCH_WEIGHTS, TEXT_MODEL, VISION_MODEL, type Step } from "./data";

/* --------------------------------- utils --------------------------------- */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Local progress of a sub-segment [a, b] of the step. */
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => 1 - (1 - t) ** 3;
/** Index of how many of `n` staggered items are visible. */
const shown = (p: number, n: number, start = 0.08, end = 0.85) =>
  Math.floor(seg(p, start, end) * n + 0.0001);
const fmt = (n: number) => Math.round(n).toLocaleString();
/** Picks a scene variant's data, falling back to a known key. */
function pick<T extends object>(
  rec: T,
  variant: string | undefined,
  fallback: keyof T,
): T[keyof T] {
  return variant && variant in rec ? rec[variant as keyof T] : rec[fallback];
}

function Reveal({
  on,
  children,
  className = "",
  as: Tag = "div",
}: {
  on: boolean;
  children: ReactNode;
  className?: string;
  as?: "div" | "li" | "span";
}) {
  return <Tag className={`pl-reveal ${on ? "is-on" : ""} ${className}`}>{children}</Tag>;
}

function Chip({ children, tone = "" }: { children: ReactNode; tone?: string }) {
  return <span className={`pl-chip ${tone}`}>{children}</span>;
}

/* ------------------------------ sample data ------------------------------ */

const RESUME = [
  { t: "Riya Sharma", k: "name", region: "Header" },
  { t: "riya.sharma@example.com · Aligarh, India", k: "meta", region: "Header" },
  { t: "EDUCATION", k: "h", region: "Education" },
  { t: "B.Tech Computer Engineering · 2022–2026 · CGPA 8.4", k: "l", region: "Education" },
  { t: "EXPERIENCE", k: "h", region: "Experience" },
  { t: "Backend Intern, Nimbus Labs · Jun–Aug 2025", k: "l", region: "Experience" },
  { t: "Built FastAPI services handling 2k requests/min", k: "b", region: "Experience" },
  { t: "PROJECTS", k: "h", region: "Projects" },
  { t: "CareerOS — multi-agent career assistant", k: "l", region: "Projects" },
  { t: "SKILLS", k: "h", region: "Skills" },
  { t: "Python · FastAPI · React · SQL · Docker", k: "l", region: "Skills" },
] as const;

const FIELDS = [
  { label: "Name", value: "Riya Sharma", line: 0 },
  { label: "Email", value: "riya.sharma@example.com", line: 1 },
  { label: "Location", value: "Aligarh, India", line: 1 },
  { label: "Education", value: "B.Tech Computer Engineering", line: 3 },
  { label: "Experience", value: "Backend Intern · Nimbus Labs", line: 5 },
  { label: "Project", value: "CareerOS", line: 8 },
  { label: "Skills", value: "Python, FastAPI, React, SQL, Docker", line: 10 },
];

function Page({
  read = 11,
  highlight,
  children,
  imageLine,
}: {
  read?: number;
  highlight?: number[] | undefined;
  children?: ReactNode;
  imageLine?: number | undefined;
}) {
  return (
    <div className="pl-page" aria-hidden>
      {RESUME.map((line, i) => (
        <div
          key={i}
          className={`pl-line pl-line-${line.k} ${i < read ? "is-read" : ""} ${highlight?.includes(i) ? "is-hl" : ""} ${imageLine === i ? "is-image" : ""}`}
        >
          <span className="pl-ln">{i + 1}</span>
          <span className="pl-lt">{line.t}</span>
        </div>
      ))}
      {children}
    </div>
  );
}

/* --------------------------------- scenes -------------------------------- */

type SceneProps = { step: Step; p: number; index: number };

function Intake({ p }: SceneProps) {
  const drop = ease(seg(p, 0, 0.28));
  const checks = [
    "PDF detected · 184 KB",
    `Within ${LIMITS.maxDocumentMb} MB limit`,
    "DOCX → PDF conversion not needed",
    "Stored in your private document folder",
  ];
  const n = shown(p, checks.length, 0.3, 0.9);
  return (
    <div className="pl-row">
      <div
        className="pl-file"
        style={{ transform: `translateY(${(1 - drop) * -40}px)`, opacity: drop }}
      >
        <FileText className="h-8 w-8" />
        <strong>riya_resume.pdf</strong>
        <small>1 page</small>
      </div>
      <ArrowRight className="pl-arrow" />
      <ul className="pl-list">
        {checks.map((c, i) => (
          <Reveal key={c} on={i < n} as="li">
            {i === 3 ? (
              <Lock className="h-3.5 w-3.5 text-accent" />
            ) : (
              <Check className="h-3.5 w-3.5 pl-ok" />
            )}
            {c}
          </Reveal>
        ))}
      </ul>
    </div>
  );
}

function Scan({ p }: SceneProps) {
  const read = Math.round(seg(p, 0.05, 0.85) * RESUME.length);
  return (
    <div className="pl-row">
      <div className="pl-page-wrap">
        <Page read={read} />
        <div className="pl-scanline" style={{ top: `${seg(p, 0.05, 0.85) * 100}%` }} />
      </div>
      <div className="pl-stream">
        <p className="pl-mini">Text blocks · page 1</p>
        {RESUME.slice(0, read)
          .slice(-5)
          .map((line) => (
            <code key={line.t}>
              <b>L{RESUME.indexOf(line) + 1}</b> {line.t}
            </code>
          ))}
        <p className="pl-mini mt-auto">
          {read} / {RESUME.length} lines kept verbatim
        </p>
      </div>
    </div>
  );
}

function Ocr({ p }: SceneProps) {
  const box = seg(p, 0.15, 0.45);
  const typed = seg(p, 0.45, 0.85);
  const text = RESUME[10].t;
  return (
    <div className="pl-row">
      <div className="pl-page-wrap">
        <Page imageLine={typed < 1 ? 10 : undefined} highlight={typed >= 1 ? [10] : []} />
        <div
          className="pl-ocr-box"
          style={{ opacity: box, transform: `scale(${0.9 + box * 0.1})` }}
        />
      </div>
      <div className="pl-stream">
        <p className="pl-mini">Low text coverage on line 11 → image region</p>
        <Reveal on={box > 0.9}>
          <code>
            <b>OCR</b> {text.slice(0, Math.round(typed * text.length))}
            {typed < 1 && <span className="pl-caret" />}
          </code>
        </Reveal>
        <Reveal on={typed >= 1}>
          <Chip tone="is-warn">marked as OCR · review carefully</Chip>
        </Reveal>
      </div>
    </div>
  );
}

const REGIONS = ["Header", "Education", "Experience", "Projects", "Skills"];
function Layout({ p }: SceneProps) {
  const n = shown(p, REGIONS.length, 0.15, 0.85);
  return (
    <div className="pl-row">
      <div className="pl-page-wrap">
        <Page />
        <div className="pl-regions">
          {REGIONS.map((r, i) => {
            const lines = RESUME.map((l, j) => (l.region === r ? j : -1)).filter((j) => j >= 0);
            return (
              <div
                key={r}
                className={`pl-region pl-region-${i} ${i < n ? "is-on" : ""}`}
                style={{
                  top: `calc(${((lines[0] ?? 0) / RESUME.length) * 100}% + 4px)`,
                  height: `calc(${(lines.length / RESUME.length) * 100}% - 4px)`,
                }}
              >
                <span>{r}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="pl-stream">
        <Chip tone="is-model">
          <Cpu className="h-3 w-3" /> {VISION_MODEL}
        </Chip>
        <p className="pl-mini">Page 1 of max {LIMITS.visionMaxPages}</p>
        {REGIONS.slice(0, n).map((r) => (
          <code key={r}>
            <b>region</b> {r.toLowerCase()}
          </code>
        ))}
        <p className="pl-mini mt-auto">Only runs with your image consent</p>
      </div>
    </div>
  );
}

function Chunks({ p }: SceneProps) {
  const fill = ease(seg(p, 0.35, 0.75));
  const chars = 1846;
  const baseline = shown(p, 5, 0.05, 0.35);
  return (
    <div className="pl-col">
      <div className="pl-row !items-start">
        <div className="pl-card flex-1">
          <p className="pl-mini">Deterministic baseline (always runs)</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["name", "email", "education", "dates", "skills"].map((f, i) => (
              <Reveal key={f} on={i < baseline}>
                <Chip tone="is-ok">{f}</Chip>
              </Reveal>
            ))}
          </div>
        </div>
        <div className="pl-card flex-1">
          <p className="pl-mini">Source batches for the AI</p>
          {[0, 1].map((b) => (
            <div key={b} className="pl-batch">
              <span>B{b + 1}</span>
              <div className="pl-bar">
                <i
                  style={{ width: b === 0 ? `${(fill * chars * 100) / LIMITS.batchChars}%` : "0%" }}
                />
              </div>
              <small>
                {b === 0 ? `${fmt(fill * chars)} / ${fmt(LIMITS.batchChars)}` : "not needed"}
              </small>
            </div>
          ))}
          <p className="pl-mini mt-2">1 of max {LIMITS.maxBatches} batches · line refs kept</p>
        </div>
      </div>
      <Reveal on={p > 0.8} className="pl-handoff">
        <ArrowRight className="h-3.5 w-3.5" /> Hand-off to <b>Resume Intelligence Agent</b>
      </Reveal>
    </div>
  );
}

function Extract({ p }: SceneProps) {
  const n = shown(p, FIELDS.length, 0.1, 0.9);
  const active = FIELDS[Math.max(0, n - 1)];
  return (
    <div className="pl-row">
      <div className="pl-page-wrap">
        <Page highlight={n && active ? [active.line] : []} />
      </div>
      <div className="pl-fields">
        <Chip tone="is-llm">
          <Cpu className="h-3 w-3" /> {TEXT_MODEL}
        </Chip>
        {FIELDS.map((f, i) => (
          <Reveal key={f.label} on={i < n}>
            <div className="pl-field">
              <span>{f.label}</span>
              <strong>{f.value}</strong>
              <em>p1·L{f.line + 1}</em>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

type CheckItem = [string, "ok" | "warn" | "fail"];
const CHECKS = {
  resume: [
    ["Name supported by p1·L1", "ok"],
    ["Email format matches its source", "ok"],
    ["Education dates consistent (2022–2026)", "ok"],
    ["“2k requests/min” kept verbatim", "ok"],
    ["Internship end date missing a year", "fail"],
    ["Docker only listed in skills → weak evidence", "warn"],
  ],
  match: [
    ["All scores finite and within 0–100", "ok"],
    ["Order follows the hybrid score", "ok"],
    ["Every reason ID exists in the catalogue", "ok"],
    ["Evidence belongs to the frozen snapshot", "ok"],
    ["Penalties applied transparently", "ok"],
  ],
  gap: [
    ["Each gap cites a job requirement", "ok"],
    ["Mandatory / preferred preserved", "ok"],
    ["Priority components sum to 1", "ok"],
    ["No confirmed fact was changed", "ok"],
    ["One guidance item disputed → needs review", "warn"],
  ],
  letter: [
    ["“Built FastAPI services…” → Experience #1", "ok"],
    ["“2k requests/min” matches source", "ok"],
    ["Company name matches the job", "ok"],
    ["“Expert in Kubernetes” → unsupported, removed", "fail"],
  ],
  tailor: [
    ["All entry IDs exist", "ok"],
    ["No duplicate bullets", "ok"],
    ["Every selected project keeps ≥ 1 bullet", "ok"],
    ["All selected sections present", "ok"],
  ],
  application: [
    ["Field IDs exist in the form schema", "ok"],
    ["No sensitive inference (visa, disability…)", "ok"],
    ["Attachments are approved documents", "ok"],
    ["Plan contains no submit action", "ok"],
  ],
} satisfies Record<string, CheckItem[]>;
function Checks({ p, step }: SceneProps) {
  const items = pick(CHECKS, step.variant, "resume");
  const n = shown(p, items.length, 0.08, 0.88);
  const icon = { ok: Check, warn: TriangleAlert, fail: X };
  return (
    <div className="pl-col">
      <ul className="pl-checks">
        {items.map(([label, s], i) => {
          const Icon = icon[s];
          return (
            <li key={label} className={`${i < n ? `is-${s}` : "is-pending"}`}>
              <span>{i < n ? <Icon className="h-3.5 w-3.5" /> : <i className="pl-spin" />}</span>
              {label}
            </li>
          );
        })}
      </ul>
      <Reveal on={p > 0.9} className="pl-handoff">
        {items.some(([, s]) => s === "fail")
          ? "Failures go to repair or are removed; nothing is silently changed."
          : "Checkpoint validated and published."}
      </Reveal>
    </div>
  );
}

function Repair({ p }: SceneProps) {
  const cycle = p < 0.4 ? 1 : 2;
  const fixed = p > 0.62;
  return (
    <div className="pl-col">
      <div className="pl-cycles">
        {Array.from({ length: LIMITS.repairCycles }, (_, i) => (
          <span key={i} className={i < cycle ? "is-on" : ""}>
            Cycle {i + 1}
          </span>
        ))}
      </div>
      <div className="pl-card">
        <p className="pl-mini">Experience · dates (permitted field)</p>
        <div className="pl-diff">
          <del>Jun 2025 – Aug</del>
          {fixed && <ins>Jun 2025 – Aug 2025</ins>}
        </div>
        <p className="pl-mini mt-2">Source p1·L6: “Jun–Aug 2025”</p>
      </div>
      <Reveal on={p > 0.8} className="pl-handoff">
        <Check className="h-3.5 w-3.5 pl-ok" /> Valid after {cycle} of {LIMITS.repairCycles} cycles
        · wording preserved
      </Reveal>
    </div>
  );
}

const GATE = {
  resume: {
    items: [
      "Name · Riya Sharma",
      "Education · B.Tech CE",
      "Experience · Nimbus Labs",
      "Skills · 5 skills",
    ],
    action: "Confirm facts",
    result: "Profile revision r4 created",
  },
  letter: {
    items: ["Opening paragraph", "Evidence paragraph", "Closing paragraph"],
    action: "Approve letter",
    result: "Letter v2 approved",
  },
  application: {
    items: ["Mapped fields reviewed", "Sensitive answers given by you", "Approved attachments"],
    action: "Approve & submit",
    result: "Submitted · tracking started",
  },
} satisfies Record<string, { items: string[]; action: string; result: string }>;
function Gate({ p, step }: SceneProps) {
  const g = pick(GATE, step.variant, "resume");
  const n = shown(p, g.items.length, 0.08, 0.6);
  const pressed = p > 0.7;
  return (
    <div className="pl-col">
      <ul className="pl-list">
        {g.items.map((it, i) => (
          <li key={it}>
            <span className={`pl-box ${i < n ? "is-on" : ""}`}>
              {i < n && <Check className="h-3 w-3" />}
            </span>
            {it}
          </li>
        ))}
      </ul>
      <div className="pl-row !justify-start">
        <button
          type="button"
          tabIndex={-1}
          className={`pl-human-btn ${pressed ? "is-pressed" : ""}`}
        >
          {pressed ? <LockOpen className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          {g.action}
        </button>
        <Reveal on={p > 0.82}>
          <Chip tone="is-ok">{g.result}</Chip>
        </Reveal>
      </div>
    </div>
  );
}

function Merge({ p }: SceneProps) {
  const rows = [
    ["Name", "Riya Sharma", "resume"],
    ["Career objective", "Backend engineering roles", "you"],
    ["Education", "B.Tech Computer Engineering", "resume"],
    ["Preferred location", "Remote · Bengaluru", "you"],
    ["Skills", "Python, FastAPI, React, SQL", "resume"],
  ];
  const n = shown(p, rows.length, 0.1, 0.85);
  return (
    <div className="pl-row !items-stretch">
      <div className="pl-sources">
        <div className="pl-card">
          <p className="pl-mini">Typed by you</p>
        </div>
        <div className="pl-card">
          <p className="pl-mini">From resume (confirmed)</p>
        </div>
      </div>
      <ArrowRight className="pl-arrow self-center" />
      <div className="pl-fields">
        {rows.map(([k, v, o], i) => (
          <Reveal key={k} on={i < n}>
            <div className="pl-field">
              <span>{k}</span>
              <strong>{v}</strong>
              <em className={o === "you" ? "is-you" : ""}>
                {o === "you" ? "entered" : "from resume"}
              </em>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

const NORMALIZE = {
  profile: [
    ["ReactJS", "React", "Project · CareerOS"],
    ["py", "Python", "Experience · Nimbus Labs"],
    ["Postgres", "PostgreSQL", "Project · CareerOS"],
    ["fast api", "FastAPI", "Experience · Nimbus Labs"],
  ],
  jobs: [
    ["k8s", "Kubernetes", "skill"],
    ["Node.js developer", "Backend Engineer", "role"],
    ["Bangalore", "Bengaluru", "location"],
    ["WFH", "Remote", "work mode"],
  ],
} satisfies Record<string, [string, string, string][]>;
function Normalize({ p, step }: SceneProps) {
  const rows = pick(NORMALIZE, step.variant, "profile");
  const n = shown(p, rows.length, 0.1, 0.85);
  return (
    <ul className="pl-map">
      {rows.map(([raw, canon, proof], i) => (
        <li key={raw} className={i < n ? "is-on" : ""}>
          <code>{raw}</code>
          <ArrowRight className="h-3.5 w-3.5" />
          <strong>{canon}</strong>
          <Chip>{proof}</Chip>
        </li>
      ))}
    </ul>
  );
}

function Completion({ p }: SceneProps) {
  const fields = [
    "Name",
    "Email",
    "Location",
    "Education",
    "Experience",
    "Projects",
    "Skills",
    "Interests",
    "Preferred roles",
    "Career objective",
  ];
  const n = Math.min(9, shown(p, 10, 0.05, 0.8));
  const pct = n * 10;
  return (
    <div className="pl-row">
      <div className="pl-ring" style={{ ["--v" as string]: `${pct}%` }}>
        <strong>{pct}%</strong>
      </div>
      <ul className="pl-grid-list">
        {fields.map((f, i) => (
          <li key={f} className={i < n ? "is-ok" : p > 0.85 && i === 9 ? "is-warn" : ""}>
            {i < n ? <Check className="h-3 w-3" /> : <span className="pl-dot" />}
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Snapshot({ p, step }: SceneProps) {
  const locked = p > 0.3;
  const consumers =
    step.variant === "match"
      ? ["Skills", "Education", "Experience", "Projects", "Location"]
      : ["Matching", "Skill gaps", "Tailoring", "Cover letters", "Applications"];
  const n = shown(p, consumers.length, 0.4, 0.9);
  return (
    <div className="pl-row">
      <div className={`pl-snapshot ${locked ? "is-locked" : ""}`}>
        {locked ? <Lock className="h-5 w-5" /> : <LockOpen className="h-5 w-5" />}
        <strong>Profile r4</strong>
        <small>{locked ? "frozen snapshot" : "confirming…"}</small>
        {step.variant === "match" && (
          <Reveal on={p > 0.35}>
            <small className="pl-strike">email · phone removed</small>
          </Reveal>
        )}
      </div>
      <ArrowRight className="pl-arrow" />
      <ul className="pl-list">
        {consumers.map((c, i) => (
          <Reveal key={c} on={i < n} as="li">
            <span className="pl-dot is-on" /> {c}
            <small className="ml-auto text-muted-foreground">
              {step.variant === "match" ? "normalised" : "reads r4"}
            </small>
          </Reveal>
        ))}
      </ul>
    </div>
  );
}

function Dataset({ p, step }: SceneProps) {
  const total = 140;
  const n = Math.round(seg(p, 0.05, 0.7) * total);
  const match = step.variant === "match";
  const dup = (i: number) => match && i % 23 === 7;
  return (
    <div className="pl-row">
      <div className="pl-dots">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={`${i < n ? "is-on" : ""} ${dup(i) && p > 0.75 ? "is-dup" : ""}`} />
        ))}
      </div>
      <div className="pl-stat">
        <strong>{fmt(seg(p, 0.05, 0.7) * LIMITS.datasetJobs)}</strong>
        <span>{match ? "jobs in the frozen snapshot" : "demo jobs generated"}</span>
        <Reveal on={p > 0.78}>
          <Chip tone={match ? "is-warn" : "is-ok"}>
            {match ? "duplicates removed by stable ID" : "stable IDs · canonical skills"}
          </Chip>
        </Reveal>
      </div>
    </div>
  );
}

const FUNNELS = {
  jobs: [
    ["Demo catalogue", 10000],
    ["Category · Engineering", 3912],
    ["Keyword · “python”", 1486],
    ["Work mode · Remote / Hybrid", 742],
    ["Location · India", 518],
  ],
  match: [
    ["Corpus after your filters", 3912],
    [`Retrieval pool (lexical + skill)`, LIMITS.retrievalPool],
    ["Scored by hybrid ranker", LIMITS.retrievalPool],
    [`Above minimum score ${LIMITS.minimumScore}`, 214],
    [`Sent to AI for reasons (top ${LIMITS.aiTopK})`, LIMITS.aiTopK],
  ],
} satisfies Record<string, [string, number][]>;
function Funnel({ p, step }: SceneProps) {
  const rows = pick(FUNNELS, step.variant, "jobs");
  const n = shown(p, rows.length, 0.05, 0.85);
  const max = rows[0]?.[1] ?? 1;
  return (
    <ul className="pl-funnel">
      {rows.map(([label, v], i) => (
        <li key={label} className={i < n ? "is-on" : ""}>
          <span>{label}</span>
          <div className="pl-bar">
            <i
              style={{
                width: i < n ? `${Math.max(2, (Math.sqrt(v) / Math.sqrt(max)) * 100)}%` : "0%",
              }}
            />
          </div>
          <strong>{fmt(v)}</strong>
          {i > 0 && i < n && (rows[i - 1]?.[1] ?? 0) > v && (
            <small>−{fmt((rows[i - 1]?.[1] ?? 0) - v)}</small>
          )}
        </li>
      ))}
    </ul>
  );
}

function Tfidf({ p }: SceneProps) {
  const jobs = [
    ["Backend Engineer", 0.62],
    ["Data Analyst", 0.41],
    ["Frontend Developer", 0.33],
  ] as const;
  const angle = 90 - seg(p, 0.1, 0.5) * 38;
  const n = shown(p, jobs.length, 0.5, 0.9);
  return (
    <div className="pl-row">
      <svg viewBox="0 0 160 120" className="pl-vectors" aria-hidden>
        <line x1="20" y1="100" x2="150" y2="100" className="pl-axis" />
        <line x1="20" y1="100" x2="20" y2="10" className="pl-axis" />
        <line x1="20" y1="100" x2="140" y2="62" className="pl-vec-a" />
        <line
          x1="20"
          y1="100"
          x2={20 + 120 * Math.cos(((angle - 0) * Math.PI) / 180)}
          y2={100 - 120 * Math.sin((angle * Math.PI) / 180) * 0.75}
          className="pl-vec-b"
        />
        <text x="104" y="58">
          you
        </text>
        <text x="26" y="16">
          job
        </text>
      </svg>
      <div className="pl-stream">
        <p className="pl-mini">cos θ between TF-IDF vectors</p>
        {jobs.map(([j, s], i) => (
          <Reveal key={j} on={i < n}>
            <div className="pl-score-row">
              <span>{j}</span>
              <div className="pl-bar">
                <i style={{ width: `${s * 100}%` }} />
              </div>
              <strong>{s.toFixed(2)}</strong>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

const JOBS = [
  { title: "Backend Engineer", c: [1, 0.62, 1, 1, 0.5, 0.6, 1, 0.8, 1], penalty: 0 },
  { title: "Data Analyst", c: [0.67, 0.41, 0.5, 0.5, 0.3, 0.6, 1, 0.5, 1], penalty: 0 },
  {
    title: "ML Engineer",
    c: [0.5, 0.38, 0.6, 0.5, 0, 0.6, 1, 0.9, 1],
    penalty: LIMITS.criticalPenalty,
  },
];
const hybrid = (job: (typeof JOBS)[number]) =>
  job.c.reduce((s, v, i) => s + v * (MATCH_WEIGHTS[i]?.weight ?? 0) * 100, 0) - job.penalty;
function Weights({ p }: SceneProps) {
  const reveal = seg(p, 0.05, 0.75);
  return (
    <div className="pl-col">
      {JOBS.map((job) => {
        let acc = 0;
        const total = hybrid(job);
        return (
          <div key={job.title} className="pl-stack-row">
            <span>{job.title}</span>
            <div className="pl-stack">
              {MATCH_WEIGHTS.map((w, i) => {
                const width = (job.c[i] ?? 0) * w.weight * 100;
                const start = acc;
                acc += width;
                const vis = clamp((reveal * 100 - start) / Math.max(width, 0.01));
                return (
                  <i
                    key={w.key}
                    className={`pl-seg-${i}`}
                    style={{ width: `${width * vis}%` }}
                    title={`${w.label} ${w.weight}`}
                  />
                );
              })}
              {job.penalty > 0 && p > 0.78 && (
                <b
                  className="pl-penalty"
                  style={{ left: `${acc - job.penalty}%`, width: `${job.penalty}%` }}
                />
              )}
            </div>
            <strong>{p > 0.8 ? Math.round(total) : "…"}</strong>
          </div>
        );
      })}
      <div className="pl-legend">
        {MATCH_WEIGHTS.map((w, i) => (
          <span key={w.key}>
            <i className={`pl-seg-${i}`} />
            {w.label} {w.weight}
          </span>
        ))}
        <span>
          <i className="pl-penalty-key" />
          Missing critical skill −{LIMITS.criticalPenalty}
        </span>
      </div>
    </div>
  );
}

function Calibration({ p }: SceneProps) {
  const pts = JOBS.map((job) => Math.round(hybrid(job)));
  const t = ease(seg(p, 0.2, 0.85));
  const curve = (x: number) => 100 / (1 + Math.exp(-(x - 52) / 16));
  const path = Array.from({ length: 41 }, (_, i) => {
    const x = (i / 40) * 100;
    return `${i ? "L" : "M"}${10 + x * 1.4},${110 - curve(x) * 0.95}`;
  }).join(" ");
  return (
    <div className="pl-row">
      <svg viewBox="0 0 160 120" className="pl-vectors" aria-hidden>
        <line x1="10" y1="110" x2="150" y2="110" className="pl-axis" />
        <line x1="10" y1="110" x2="10" y2="5" className="pl-axis" />
        <path
          d={path}
          className="pl-curve"
          style={{ strokeDashoffset: 300 * (1 - seg(p, 0, 0.3)) }}
        />
        {pts.map((raw, i) => {
          const cy = 110 - curve(raw) * 0.95 * t;
          return <circle key={i} cx={10 + raw * 1.4} cy={t ? cy : 110} r="3.2" className="pl-pt" />;
        })}
        <text x="118" y="106">
          raw
        </text>
        <text x="14" y="12">
          match %
        </text>
      </svg>
      <div className="pl-stream">
        <p className="pl-mini">Monotonic: order never changes</p>
        {pts.map((raw, i) => (
          <div key={i} className="pl-score-row">
            <span>{JOBS[i]?.title}</span>
            <code>{raw}</code>
            <ArrowRight className="h-3 w-3" />
            <strong>{p > 0.85 ? `${Math.round(curve(raw))}%` : "…"}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

const REASONS = {
  match: [
    ["R03", "Has 4 of 4 required skills", true],
    ["R11", "Backend internship matches the role", true],
    ["R17", "Project CareerOS uses FastAPI", true],
    ["—", "“Strong leadership experience” (not in catalogue)", false],
    ["R22", "Open to remote work", true],
  ],
  gap: [
    ["A07", "Containerise CareerOS with Docker Compose", true],
    ["A12", "Kubernetes fundamentals course + small deploy", true],
    ["—", "“Guaranteed job after this course” (not allowed)", false],
    ["A19", "Add AWS deployment to an existing project", true],
  ],
} satisfies Record<string, [string, string, boolean][]>;
function Reasons({ p, step }: SceneProps) {
  const rows = pick(REASONS, step.variant, "match");
  const n = shown(p, rows.length, 0.1, 0.85);
  return (
    <div className="pl-col">
      <Chip tone="is-llm">
        <Cpu className="h-3 w-3" /> {TEXT_MODEL} · picks IDs from a catalogue
      </Chip>
      <ul className="pl-checks">
        {rows.map(([id, text, ok], i) => (
          <li key={text} className={i < n ? (ok ? "is-ok" : "is-fail") : "is-pending"}>
            <span>
              {i < n ? (
                ok ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Ban className="h-3.5 w-3.5" />
                )
              ) : (
                <i className="pl-spin" />
              )}
            </span>
            <code>{id}</code>
            <span className={!ok && i < n ? "line-through opacity-70" : ""}>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type CompareRow = [string, string, "met" | "partial" | "missing" | "pick" | "skip", string];
const COMPARE = {
  inventory: {
    left: "Your skill",
    right: "Evidence",
    rows: [
      ["Python", "strong", "met", "Experience + Project"],
      ["FastAPI", "strong", "met", "Experience · Nimbus Labs"],
      ["SQL", "medium", "partial", "Project only"],
      ["Docker", "weak", "partial", "Listed in skills only"],
    ],
  },
  requirements: {
    left: "Backend Engineer requires",
    right: "Type",
    rows: [
      ["Python", "", "met", "mandatory"],
      ["SQL", "", "met", "mandatory"],
      ["Docker", "", "met", "mandatory"],
      ["Kubernetes", "", "partial", "preferred"],
      ["AWS", "", "partial", "preferred"],
    ],
  },
  compare: {
    left: "Requirement",
    right: "Your evidence",
    rows: [
      ["Python", "", "met", "Experience + Project"],
      ["SQL", "", "met", "Project · CareerOS"],
      ["Docker", "", "partial", "Skills list only"],
      ["Kubernetes", "", "missing", "—"],
      ["AWS", "", "missing", "—"],
    ],
  },
  relevance: {
    left: "Job asks for",
    right: "Selected evidence",
    rows: [
      ["Building APIs", "", "pick", "FastAPI services, 2k req/min"],
      ["Python", "", "pick", "Nimbus Labs internship"],
      ["Product thinking", "", "pick", "CareerOS project"],
      ["Kubernetes", "", "skip", "No evidence → not claimed"],
    ],
  },
  tailor: {
    left: "Entry",
    right: "Relevance",
    rows: [
      ["Backend Intern · Nimbus Labs", "", "pick", "0.92 · API work"],
      ["CareerOS project", "", "pick", "0.81 · FastAPI, agents"],
      ["B.Tech Computer Engineering", "", "pick", "0.55 · required degree"],
      ["Portfolio website", "", "skip", "0.18 · not relevant"],
    ],
  },
} satisfies Record<string, { left: string; right: string; rows: CompareRow[] }>;
const STATUS_LABEL = {
  met: "met",
  partial: "partial",
  missing: "missing",
  pick: "selected",
  skip: "skipped",
};
function Compare({ p, step }: SceneProps) {
  const c = pick(COMPARE, step.variant, "compare");
  const n = shown(p, c.rows.length, 0.08, 0.85);
  const typeOnly = step.variant === "requirements";
  return (
    <div className="pl-table" role="table" aria-hidden>
      <div className="pl-thead">
        <span>{c.left}</span>
        <span />
        <span>{c.right}</span>
      </div>
      {c.rows.map(([a, strength, s, b], i) => (
        <div key={a} className={`pl-trow ${i < n ? "is-on" : ""}`}>
          <span>
            {a}
            {strength && <em className={`pl-strength is-${strength}`}>{strength}</em>}
          </span>
          {typeOnly ? <span /> : <Chip tone={`is-${s}`}>{STATUS_LABEL[s]}</Chip>}
          <span className="text-muted-foreground">
            {typeOnly ? <Chip tone={b === "mandatory" ? "is-met" : ""}>{b}</Chip> : b}
          </span>
        </div>
      ))}
    </div>
  );
}

const GAPS = [
  { skill: "Kubernetes", c: [0, 0.7, 0.6, 0.8, 0.4, 0.7, 0.5, 0.3] },
  { skill: "Docker", c: [1, 0.9, 0.8, 0.9, 0.9, 0.8, 0.9, 0.8] },
  { skill: "AWS", c: [0, 0.5, 0.5, 0.6, 0.5, 0.9, 0.4, 0.4] },
];
function Priority({ p }: SceneProps) {
  const reveal = seg(p, 0.05, 0.8);
  const rows = GAPS.map((g) => ({
    ...g,
    total: g.c.reduce((s, v, i) => s + v * (GAP_WEIGHTS[i]?.weight ?? 0) * 100, 0),
  })).sort((a, b) => b.total - a.total);
  return (
    <div className="pl-col">
      {rows.map((g) => {
        let acc = 0;
        return (
          <div key={g.skill} className="pl-stack-row">
            <span>{g.skill}</span>
            <div className="pl-stack">
              {GAP_WEIGHTS.map((w, i) => {
                const width = (g.c[i] ?? 0) * w.weight * 100;
                const start = acc;
                acc += width;
                return (
                  <i
                    key={w.key}
                    className={`pl-seg-${i}`}
                    style={{
                      width: `${width * clamp((reveal * 100 - start) / Math.max(width, 0.01))}%`,
                    }}
                  />
                );
              })}
            </div>
            <strong>{p > 0.82 ? Math.round(g.total) : "…"}</strong>
          </div>
        );
      })}
      <div className="pl-legend">
        {GAP_WEIGHTS.map((w, i) => (
          <span key={w.key}>
            <i className={`pl-seg-${i}`} />
            {w.label} {w.weight}
          </span>
        ))}
      </div>
    </div>
  );
}

const LETTER: [string, string | null][] = [
  ["Dear Hiring Team at Orbit Systems,", null],
  ["I am applying for the Backend Engineer role. ", null],
  [
    "During my internship at Nimbus Labs I built FastAPI services handling 2k requests/min",
    "Experience #1",
  ],
  [", and I designed CareerOS, a multi-agent career assistant", "Project #1"],
  [". My B.Tech in Computer Engineering gives me a strong foundation", "Education #1"],
  [" for your team.", null],
];
function Compose({ p }: SceneProps) {
  const total = LETTER.reduce((s, [t]) => s + t.length, 0);
  let budget = Math.round(seg(p, 0.05, 0.9) * total);
  return (
    <div className="pl-letter">
      {LETTER.map(([text, src], i) => {
        const take = Math.max(0, Math.min(text.length, budget));
        budget -= text.length;
        if (!take) return null;
        return (
          <span key={i} className={src ? "pl-claim" : ""}>
            {i === 1 && <br />}
            {text.slice(0, take)}
            {src && take === text.length && <sup>{src}</sup>}
            {i === 0 && take === text.length && <br />}
          </span>
        );
      })}
      {p < 0.9 && <span className="pl-caret" />}
    </div>
  );
}

function Compile({ p, step }: SceneProps) {
  const tex = [
    "\\documentclass{letter}",
    "\\usepackage{fontspec}",
    step.variant === "resume" ? "\\section{Experience}" : "\\opening{Dear Hiring Team,}",
    "\\escape{user text}",
    "\\end{document}",
  ];
  const n = shown(p, tex.length, 0.05, 0.45);
  const page = ease(seg(p, 0.5, 0.85));
  return (
    <div className="pl-row">
      <pre className="pl-tex">
        {tex.slice(0, n).map((l) => (
          <div key={l}>{l}</div>
        ))}
      </pre>
      <ArrowRight className="pl-arrow" />
      <div
        className="pl-pdf"
        style={{ opacity: page, transform: `translateY(${(1 - page) * 14}px)` }}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <i key={i} style={{ width: `${[60, 90, 85, 92, 70, 88, 40][i]}%` }} />
        ))}
        <Reveal on={p > 0.88}>
          <Chip tone="is-ok">xelatex · PDF quality ✓</Chip>
        </Reveal>
      </div>
    </div>
  );
}

/** Row height (28px) + gap (5px) in .pl-order. */
const ROW_PX = 33;
function Diff({ p }: SceneProps) {
  const original = [
    "Summary",
    "Education",
    "Portfolio website",
    "CareerOS project",
    "Nimbus Labs internship",
    "Skills",
  ];
  const tailored = ["Summary", "Nimbus Labs internship", "CareerOS project", "Skills", "Education"];
  const t = ease(seg(p, 0.2, 0.8));
  return (
    <div className="pl-row !items-start">
      <div className="pl-card flex-1">
        <p className="pl-mini">Original order</p>
        <ol className="pl-order">
          {original.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </div>
      <ArrowRight className="pl-arrow self-center" />
      <div className="pl-card flex-1">
        <p className="pl-mini">Tailored · Backend Engineer</p>
        <ol className="pl-order is-moving">
          {original.map((x, i) => {
            const target = tailored.indexOf(x);
            const dropped = target < 0;
            const y = ((dropped ? original.length - 1 : target) - i) * ROW_PX * t;
            return (
              <li
                key={x}
                className={dropped ? "is-dropped" : target !== i ? "is-moved" : ""}
                style={{ transform: `translateY(${y}px)`, opacity: dropped ? 1 - t * 0.7 : 1 }}
              >
                {x}
                {dropped && t > 0.6 && <small> · not selected</small>}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

const FORM: [string, string, "safe" | "you" | "na", string][] = [
  ["Full name", "Riya Sharma", "safe", "profile.name"],
  ["Email", "riya.sharma@example.com", "safe", "profile.email"],
  ["Graduation year", "2026", "safe", "education[0].end"],
  ["Why this company?", "Your answer", "you", "needs you"],
  ["Work authorisation", "Your answer", "you", "sensitive"],
  ["Portfolio URL", "—", "na", "not in profile"],
];
const FORM_TAG = { safe: "safe to fill", you: "needs you", na: "unavailable" };
function Form({ p, step }: SceneProps) {
  const n = shown(p, FORM.length, 0.08, 0.85);
  if (step.variant === "documents") {
    const docs = [
      ["Tailored resume · Backend Engineer v2", "approved", true],
      ["Cover letter · Orbit Systems v2", "approved", true],
      ["Original resume", "superseded", false],
      ["Draft letter v1", "not approved", false],
    ] as const;
    const m = shown(p, docs.length, 0.1, 0.8);
    return (
      <ul className="pl-checks">
        {docs.map(([d, s, ok], i) => (
          <li key={d} className={i < m ? (ok ? "is-ok" : "is-muted") : "is-pending"}>
            <span>
              {i < m ? (
                ok ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )
              ) : (
                <i className="pl-spin" />
              )}
            </span>
            <FileText className="h-3.5 w-3.5" /> {d}
            <small className="ml-auto">{s}</small>
          </li>
        ))}
      </ul>
    );
  }
  const map = step.variant === "map";
  return (
    <div className="pl-form">
      {FORM.map(([label, value, kind, src], i) => (
        <div key={label} className={`pl-form-row ${i < n ? "is-on" : ""}`}>
          <span>{label}</span>
          <div className={`pl-input ${map && kind === "safe" && i < n ? "is-filled" : ""}`}>
            {map ? (
              kind === "safe" && i < n ? (
                value
              ) : (
                <em>{kind === "you" ? "waiting for you" : "left blank"}</em>
              )
            ) : (
              <em>—</em>
            )}
          </div>
          {i < n && <Chip tone={`is-${kind}`}>{map ? src : FORM_TAG[kind]}</Chip>}
        </div>
      ))}
    </div>
  );
}

function Mcp({ p }: SceneProps) {
  const tools = [
    ["get_form_schema", true],
    ["fill_field", true],
    ["upload_document", true],
    ["submit_application", false],
  ] as const;
  const n = shown(p, tools.length, 0.15, 0.85);
  return (
    <div className="pl-row">
      <div className="pl-portal">
        <Server className="h-5 w-5" />
        <strong>Portal MCP server</strong>
        <small>{p > 0.1 ? "connected · 4 tools" : "connecting…"}</small>
      </div>
      <ArrowRight className="pl-arrow" />
      <ul className="pl-checks">
        {tools.map(([t, ok], i) => (
          <li key={t} className={i < n ? (ok ? "is-ok" : "is-fail") : "is-pending"}>
            <span>
              {i < n ? (
                ok ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Ban className="h-3.5 w-3.5" />
                )
              ) : (
                <i className="pl-spin" />
              )}
            </span>
            <code>{t}</code>
            <small className="ml-auto">{ok ? "allowed in plan" : "blocked · yours only"}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Track({ p }: SceneProps) {
  const states = [
    "Prepared",
    "Pre-filled",
    "Awaiting your approval",
    "Submitted",
    "Recruiter review",
  ];
  const n = Math.min(3, shown(p, states.length, 0.2, 0.9));
  return (
    <div className="pl-col">
      <Reveal on={p > 0.05}>
        <Chip tone="is-ok">Duplicate check · job ID not tracked before</Chip>
      </Reveal>
      <ol className="pl-timeline">
        {states.map((s, i) => (
          <li key={s} className={i < n ? "is-done" : i === n ? "is-next" : ""}>
            <span />
            {s}
            {i === n && <small> · proposed, you decide</small>}
          </li>
        ))}
      </ol>
    </div>
  );
}

const STATIONS = ["Match", "Gaps", "Resume", "Letter", "Apply", "Track"];
const ARTIFACTS = [
  "Backend Engineer · 89% match · 4/4 required skills",
  "Docker (partial), Kubernetes and AWS (missing)",
  "Internship and CareerOS moved to the top",
  "3 paragraphs · every claim linked to evidence",
  "5 fields pre-filled · 2 need you · no auto-submit",
  "Submitted → Recruiter review → Interview",
];
function Stations({
  index,
  p,
  labels,
  artifacts,
}: {
  index: number;
  p: number;
  labels: string[];
  artifacts: string[];
}) {
  return (
    <div className="pl-col">
      <div className="pl-stations">
        {labels.map((s, i) => (
          <div
            key={s}
            className={`pl-station ${i < index ? "is-done" : i === index ? "is-active" : ""}`}
          >
            <span>{i < index ? <Check className="h-3 w-3" /> : i + 1}</span>
            <small>{s}</small>
            {i < labels.length - 1 && (
              <b className="pl-link">
                <i
                  style={{
                    width: i < index ? "100%" : i === index ? `${seg(p, 0.5, 1) * 100}%` : "0%",
                  }}
                />
              </b>
            )}
          </div>
        ))}
      </div>
      <div className="pl-card pl-artifact" key={index}>
        <p className="pl-mini">Output</p>
        <strong>{artifacts[index]}</strong>
      </div>
    </div>
  );
}
function Journey({ index, p }: SceneProps) {
  return <Stations index={index} p={p} labels={STATIONS} artifacts={ARTIFACTS} />;
}
function System({ index, p }: SceneProps) {
  return (
    <Stations
      index={index}
      p={p}
      labels={["Resume", "Profile", "Match", "Gaps", "Documents", "Apply"]}
      artifacts={[
        "7 facts extracted · each linked to p1·Lx",
        "Profile r4 frozen · 90% complete",
        "1,200 jobs scored → 214 above 30 → top 8 explained",
        "3 gaps prioritised · Docker first",
        "Tailored resume + cover letter, both validated",
        "Application pre-filled · waiting for your approval",
      ]}
    />
  );
}

const ZONES = {
  local: ["Session cookie", "SQLite database", "Private documents", "TF-IDF + rules"],
  external: ["Text batches (≤ 9k chars)", "Page images (only with consent)"],
};
function Boundary({ p, step }: SceneProps) {
  const v = step.variant;
  const hl = {
    session: ["Session cookie"],
    storage: ["SQLite database", "Private documents"],
    consent: ["Text batches (≤ 9k chars)", "Page images (only with consent)"],
    fallback: ["TF-IDF + rules"],
  };
  const on = (x: string) => p > 0.15 && (pick(hl, v, "session") as string[]).includes(x);
  return (
    <div className="pl-row !items-stretch">
      <div className="pl-zone">
        <p className="pl-mini">
          <Server className="inline h-3 w-3" /> This machine
        </p>
        {ZONES.local.map((x) => (
          <span key={x} className={on(x) ? "is-on" : ""}>
            {x}
          </span>
        ))}
      </div>
      <div className={`pl-gate-line ${v === "consent" && p > 0.4 ? "is-open" : ""}`}>
        {v === "consent" ? (
          p > 0.4 ? (
            <LockOpen className="h-4 w-4" />
          ) : (
            <Lock className="h-4 w-4" />
          )
        ) : (
          <Lock className="h-4 w-4" />
        )}
        {v === "consent" && p > 0.45 && (
          <i className="pl-packet" style={{ left: `${seg(p, 0.45, 0.9) * 100}%` }} />
        )}
      </div>
      <div className={`pl-zone is-external ${v === "fallback" ? "is-off" : ""}`}>
        <p className="pl-mini">
          <Cloud className="inline h-3 w-3" /> Groq (optional)
        </p>
        {ZONES.external.map((x) => (
          <span key={x} className={on(x) ? "is-on" : ""}>
            {x}
          </span>
        ))}
        {v === "fallback" && <small>no key → local engines, labelled</small>}
      </div>
    </div>
  );
}

const SCENES: Record<string, (props: SceneProps) => ReactNode> = {
  intake: Intake,
  scan: Scan,
  ocr: Ocr,
  layout: Layout,
  chunks: Chunks,
  extract: Extract,
  checks: Checks,
  repair: Repair,
  gate: Gate,
  merge: Merge,
  normalize: Normalize,
  completion: Completion,
  snapshot: Snapshot,
  dataset: Dataset,
  funnel: Funnel,
  tfidf: Tfidf,
  weights: Weights,
  calibration: Calibration,
  reasons: Reasons,
  compare: Compare,
  priority: Priority,
  compose: Compose,
  compile: Compile,
  diff: Diff,
  form: Form,
  mcp: Mcp,
  track: Track,
  journey: Journey,
  system: System,
  boundary: Boundary,
};

export function Scene(props: SceneProps) {
  const Component = SCENES[props.step.scene];
  return <div className="pl-scene">{Component ? <Component {...props} /> : null}</div>;
}
