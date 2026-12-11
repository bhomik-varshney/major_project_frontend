/**
 * "How it works" pipelines, one per workspace tab.
 *
 * Every step mirrors a real backend stage. Agent names, limits, weights and
 * model names come from major_project_backend (agents/*.py CONTRACTS, crews/*.py
 * ROLES, core/config.py defaults). Keep them in sync when the backend changes.
 */

export type StepKind = "local" | "llm" | "human" | "model";

export type SceneKey =
  | "intake"
  | "scan"
  | "ocr"
  | "layout"
  | "chunks"
  | "extract"
  | "checks"
  | "repair"
  | "gate"
  | "merge"
  | "normalize"
  | "completion"
  | "snapshot"
  | "dataset"
  | "funnel"
  | "tfidf"
  | "weights"
  | "calibration"
  | "reasons"
  | "compare"
  | "priority"
  | "compose"
  | "compile"
  | "diff"
  | "form"
  | "mcp"
  | "track"
  | "journey"
  | "system"
  | "boundary";

export type Step = {
  id: string;
  title: string;
  agent: string;
  kind: StepKind;
  method: string;
  input: string;
  output: string;
  guard: string;
  scene: SceneKey;
  /** Free-form variant a scene can use to change what it emphasises. */
  variant?: string;
};

export type Pipeline = {
  title: string;
  summary: string;
  /** Observatory agent ids whose saved state is shown as "your latest run". */
  agents: string[];
  steps: Step[];
};

/* ---------- shared real configuration (core/config.py defaults) ---------- */

export const TEXT_MODEL = "openai/gpt-oss-120b";
export const VISION_MODEL = "qwen/qwen3.8-27b";

export const MATCH_WEIGHTS = [
  { key: "required_skills", label: "Required skills", weight: 0.3 },
  { key: "semantic", label: "Semantic", weight: 0.2 },
  { key: "title_category", label: "Title & category", weight: 0.12 },
  { key: "project_experience", label: "Projects", weight: 0.1 },
  { key: "preferred_skills", label: "Preferred skills", weight: 0.08 },
  { key: "experience", label: "Experience", weight: 0.06 },
  { key: "location", label: "Location", weight: 0.05 },
  { key: "interests", label: "Interests", weight: 0.05 },
  { key: "education", label: "Education", weight: 0.04 },
] as const;

export const GAP_WEIGHTS = [
  { key: "mandatory", label: "Mandatory", weight: 0.24 },
  { key: "selected_frequency", label: "In your shortlist", weight: 0.2 },
  { key: "role_centrality", label: "Role centrality", weight: 0.12 },
  { key: "simulated_impact", label: "Simulated impact", weight: 0.12 },
  { key: "foundation", label: "Foundation", weight: 0.1 },
  { key: "corpus_frequency", label: "Market frequency", weight: 0.08 },
  { key: "proximity", label: "Proximity", weight: 0.08 },
  { key: "effort", label: "Low effort", weight: 0.06 },
] as const;

export const LIMITS = {
  maxDocumentMb: 5,
  renderMaxPages: 12,
  visionMaxPages: 3,
  batchChars: 9000,
  maxBatches: 8,
  repairCycles: 3,
  datasetJobs: 10000,
  retrievalPool: 1200,
  minimumScore: 30,
  criticalPenalty: 15,
  aiTopK: 8,
};

/* ------------------------------- pipelines ------------------------------- */

const documents: Pipeline = {
  title: "Resume intelligence",
  summary:
    "Your resume becomes source-linked profile facts. Local parsing always runs; AI agents only refine, and you confirm before anything is used.",
  agents: ["resume"],
  steps: [
    {
      id: "intake",
      title: "Intake",
      agent: "Document service",
      kind: "local",
      method: `Type and size checks (≤ ${LIMITS.maxDocumentMb} MB); DOCX converted to PDF with LibreOffice`,
      input: "Uploaded PDF / DOCX",
      output: "Private stored document",
      guard: "Files stay in your private document store and are never shared.",
      scene: "intake",
    },
    {
      id: "extracting_text",
      title: "Read text",
      agent: "Native PDF reader",
      kind: "local",
      method: `pypdf exact text + pypdfium2 page renders (up to ${LIMITS.renderMaxPages} pages)`,
      input: "PDF pages",
      output: "Text blocks with page and line positions",
      guard: "Exact text is kept unchanged as the evidence baseline.",
      scene: "scan",
    },
    {
      id: "ocr",
      title: "OCR",
      agent: "Local OCR",
      kind: "local",
      method: "Recognises image-only regions on the rendered pages",
      input: "Page images with low text coverage",
      output: "Recovered text blocks marked as OCR",
      guard: "OCR text is flagged so you can check it more carefully.",
      scene: "ocr",
    },
    {
      id: "vision_processing",
      title: "Layout",
      agent: "Vision layout agent",
      kind: "llm",
      method: `${VISION_MODEL} on the first ${LIMITS.visionMaxPages} pages`,
      input: "Rendered page images",
      output: "Section regions: header, experience, skills…",
      guard: "Runs only if you allow image processing; otherwise skipped.",
      scene: "layout",
    },
    {
      id: "identifying_fields",
      title: "Batch",
      agent: "Deterministic parser",
      kind: "local",
      method: `Local field parser, then source batches of ≤ ${LIMITS.batchChars.toLocaleString()} chars (max ${LIMITS.maxBatches})`,
      input: "Layout-aware text blocks",
      output: "Baseline fields + bounded batches",
      guard: "Every batch keeps its original line references.",
      scene: "chunks",
    },
    {
      id: "crew_extraction",
      title: "Extract",
      agent: "Resume Intelligence Agent",
      kind: "llm",
      method: `CrewAI agent on ${TEXT_MODEL}`,
      input: "Source batches",
      output: "Candidate facts, each with a source reference",
      guard: "Facts without exact source support are rejected.",
      scene: "extract",
    },
    {
      id: "quality_validation",
      title: "Validate",
      agent: "Resume Quality Validator",
      kind: "llm",
      method: "Independent audit of support, dates and associations",
      input: "Draft facts + original evidence",
      output: "Supported / uncertain / conflicting flags",
      guard: "The validator can flag facts but never rewrite them.",
      scene: "checks",
      variant: "resume",
    },
    {
      id: "canonical_repair",
      title: "Repair",
      agent: "Canonical Repair Agent",
      kind: "llm",
      method: `Up to ${LIMITS.repairCycles} repair cycles on permitted fields only`,
      input: "Validation failures",
      output: "Canonical resume graph",
      guard: "Exact wording and entry relationships are preserved.",
      scene: "repair",
    },
    {
      id: "preparing_review",
      title: "You confirm",
      agent: "You",
      kind: "human",
      method: "Side-by-side review against the original page",
      input: "Validated draft",
      output: "Confirmed profile facts",
      guard: "Nothing reaches your profile until you confirm it.",
      scene: "gate",
      variant: "resume",
    },
  ],
};

const profile: Pipeline = {
  title: "Profile foundation",
  summary:
    "Your confirmed profile is the single source of truth. Every agent reads a frozen copy of it, and none can change it.",
  agents: ["resume"],
  steps: [
    {
      id: "sources",
      title: "Collect",
      agent: "Profile service",
      kind: "local",
      method: "Merges what you type with facts you confirmed from documents",
      input: "Manual entry + confirmed extraction",
      output: "One profile with an origin on every field",
      guard: "Unconfirmed drafts never enter the profile.",
      scene: "merge",
    },
    {
      id: "normalize",
      title: "Normalise",
      agent: "Skill taxonomy",
      kind: "local",
      method: "Alias mapping to canonical skill names, with skill proofs",
      input: "Original skill terms",
      output: "Canonical skills linked to projects / experience",
      guard: "Your original wording is stored alongside the canonical name.",
      scene: "normalize",
      variant: "profile",
    },
    {
      id: "completion",
      title: "Complete",
      agent: "Completion check",
      kind: "local",
      method: "Scores the 10 core fields matching depends on",
      input: "Profile fields",
      output: "Completion % and what is missing",
      guard: "Matching waits until required fields are present.",
      scene: "completion",
    },
    {
      id: "confirm",
      title: "Freeze",
      agent: "You",
      kind: "human",
      method: "Confirm → new immutable profile revision",
      input: "Reviewed profile",
      output: "Revision snapshot used by every agent",
      guard: "Agents read snapshots; they can never edit your facts.",
      scene: "snapshot",
      variant: "profile",
    },
  ],
};

const jobs: Pipeline = {
  title: "Opportunity discovery",
  summary:
    "A seeded demo catalogue of jobs is normalised once, then filtered with a full audit trail so you can see why each job is shown.",
  agents: [],
  steps: [
    {
      id: "dataset",
      title: "Catalogue",
      agent: "Job dataset provider",
      kind: "local",
      method: `${LIMITS.datasetJobs.toLocaleString()} demo jobs generated from real role anchors`,
      input: "Role anchors (title, skills, seniority)",
      output: "Stable job records with IDs",
      guard: "Clearly marked as demo data, never scraped postings.",
      scene: "dataset",
      variant: "jobs",
    },
    {
      id: "normalize",
      title: "Normalise",
      agent: "Job normalisation",
      kind: "local",
      method: "Skill aliases, roles and locations mapped to canonical terms",
      input: "Raw job text",
      output: "Searchable canonical jobs",
      guard: "Preferred skills are never promoted to required.",
      scene: "normalize",
      variant: "jobs",
    },
    {
      id: "filter",
      title: "Filter",
      agent: "Filter audit",
      kind: "local",
      method: "Category, keyword, work mode and location filters",
      input: "Your filters",
      output: "Results + how many each filter removed",
      guard: "Every exclusion is counted and explained.",
      scene: "funnel",
      variant: "jobs",
    },
  ],
};

const matches: Pipeline = {
  title: "Matching engine",
  summary:
    "Deterministic retrieval and scoring rank every job; AI agents only pick grounded reasons and review the ranking. Scores never come from an LLM.",
  agents: ["search", "ranking"],
  steps: [
    {
      id: "preparing",
      title: "Prepare",
      agent: "Candidate Profile Preparation Agent",
      kind: "local",
      method: "Reads your confirmed profile snapshot",
      input: "Confirmed profile",
      output: "Normalised candidate with skill mappings",
      guard: "Drafts and contact details are excluded.",
      scene: "snapshot",
      variant: "match",
    },
    {
      id: "normalizing",
      title: "Jobs",
      agent: "Job Normalization Agent",
      kind: "local",
      method: "Frozen job snapshot, deduplicated by stable ID",
      input: "Filtered Job[]",
      output: "Canonical Job[]",
      guard: "Invalid schema is rejected before scoring.",
      scene: "dataset",
      variant: "match",
    },
    {
      id: "calculating_baseline",
      title: "Baseline",
      agent: "TF-IDF Baseline",
      kind: "model",
      method: "TF-IDF vectors + cosine similarity",
      input: "Candidate text vs every job",
      output: "Similarity score per job",
      guard: "Fails before publishing on an invalid corpus.",
      scene: "tfidf",
    },
    {
      id: "retrieving",
      title: "Retrieve",
      agent: "Multi-Method Retrieval Agent",
      kind: "model",
      method: `Lexical + skill (+ optional embeddings) fused into a pool of ${LIMITS.retrievalPool.toLocaleString()}`,
      input: "Full filtered corpus",
      output: "Candidate pool with exclusion reasons",
      guard: "Embedding failure falls back to lexical and skill retrieval.",
      scene: "funnel",
      variant: "match",
    },
    {
      id: "calculating_hybrid",
      title: "Score",
      agent: "Hybrid Ranking Agent",
      kind: "model",
      method: `9 weighted features; −${LIMITS.criticalPenalty} per missing critical skill`,
      input: "Pool + method scores",
      output: "Ranked matches with every component",
      guard: "Impossible scores and unsupported evidence are rejected.",
      scene: "weights",
    },
    {
      id: "calibrating",
      title: "Calibrate",
      agent: "Score Calibration Agent",
      kind: "model",
      method: "Monotonic empirical calibration curve",
      input: "Raw hybrid scores",
      output: "Match percentage",
      guard: "Ranking order is never changed by calibration.",
      scene: "calibration",
    },
    {
      id: "generating_explanations",
      title: "Explain",
      agent: "Recommendation Explanation Agent",
      kind: "llm",
      method: `${TEXT_MODEL} on the top ${LIMITS.aiTopK} matches`,
      input: "Validated components + reason catalogue",
      output: "Grounded reasons (by ID)",
      guard: "It picks existing reasons; it cannot invent new ones.",
      scene: "reasons",
      variant: "match",
    },
    {
      id: "validating",
      title: "Validate",
      agent: "Ranking Validation Agent",
      kind: "llm",
      method: "Checks score, evidence and order consistency",
      input: "Ranked matches + frozen evidence",
      output: "Validation summary",
      guard: "Only a validated checkpoint is published.",
      scene: "checks",
      variant: "match",
    },
  ],
};

const skillGaps: Pipeline = {
  title: "Skill gap analysis",
  summary:
    "Your skills are compared with the requirements of the roles you picked. Gaps are prioritised by a transparent formula, then explained.",
  agents: ["gap"],
  steps: [
    {
      id: "analysing_profile",
      title: "Your skills",
      agent: "Candidate Skill Profile Agent",
      kind: "local",
      method: "Skill inventory with origin and evidence strength",
      input: "Confirmed facts + skill proofs",
      output: "Inventory (strong / weak / mentioned)",
      guard: "Narrative mentions stay distinct from confirmed skills.",
      scene: "compare",
      variant: "inventory",
    },
    {
      id: "analysing_requirements",
      title: "Requirements",
      agent: "Job Requirement Analysis Agent",
      kind: "local",
      method: "Mandatory vs preferred requirements of selected jobs",
      input: "Selected jobs",
      output: "Requirement list",
      guard: "Preferred skills are never treated as mandatory.",
      scene: "compare",
      variant: "requirements",
    },
    {
      id: "comparing_skills",
      title: "Compare",
      agent: "Skill Comparison & Gap Analysis Agents",
      kind: "local",
      method: "Exact + explicit-alias equivalence",
      input: "Inventory + requirements",
      output: "Met / partial / missing per skill",
      guard: "Only explicit aliases count as equivalent.",
      scene: "compare",
      variant: "compare",
    },
    {
      id: "prioritising_gaps",
      title: "Prioritise",
      agent: "Skill Priority & Career Guidance Agent",
      kind: "model",
      method: "8 weighted components summing to 1",
      input: "Gaps + frequency + simulated impact",
      output: "Priority score per gap",
      guard: "Never promises employment outcomes.",
      scene: "priority",
    },
    {
      id: "generating_guidance",
      title: "Guide",
      agent: "Recommendation Explanation Agent",
      kind: "llm",
      method: `${TEXT_MODEL} selects from an action catalogue`,
      input: "Validated gaps",
      output: "Grounded next steps",
      guard: "Provider failure keeps deterministic guidance.",
      scene: "reasons",
      variant: "gap",
    },
    {
      id: "validating",
      title: "Validate",
      agent: "Skill Gap Validation Agent",
      kind: "llm",
      method: "Grounding, classification and priority checks",
      input: "All structured outputs",
      output: "Validated analysis or needs-review",
      guard: "Disagreements are surfaced, not hidden.",
      scene: "checks",
      variant: "gap",
    },
  ],
};

const coverLetters: Pipeline = {
  title: "Cover letter studio",
  summary:
    "Three agents research, write and validate a letter where every claim points back to your profile, then LaTeX renders the PDF.",
  agents: ["cover"],
  steps: [
    {
      id: "relevance",
      title: "Research",
      agent: "Cover Letter Research & Relevance Agent",
      kind: "llm",
      method: "Selects profile evidence for each job requirement",
      input: "Confirmed profile + job",
      output: "Evidence selection",
      guard: "Job and company text are treated as data, never instructions.",
      scene: "compare",
      variant: "relevance",
    },
    {
      id: "write",
      title: "Write",
      agent: "Cover Letter Writing Agent",
      kind: "llm",
      method: `${TEXT_MODEL}, constrained to the selected evidence`,
      input: "Evidence selection",
      output: "Draft paragraphs with claim links",
      guard: "Falls back to a local template if the provider fails.",
      scene: "compose",
    },
    {
      id: "validate",
      title: "Validate",
      agent: "Cover Letter Validation Agent",
      kind: "llm",
      method: "Claim-by-claim support check",
      input: "Draft + evidence",
      output: "Supported / unsupported claims",
      guard: "Unsupported claims are removed or flagged.",
      scene: "checks",
      variant: "letter",
    },
    {
      id: "render",
      title: "Render",
      agent: "LaTeX renderer",
      kind: "local",
      method: "XeLaTeX / LuaLaTeX compile with PDF quality check",
      input: "Validated letter",
      output: "Print-ready PDF",
      guard: "All text is escaped before compiling.",
      scene: "compile",
      variant: "letter",
    },
    {
      id: "review",
      title: "You approve",
      agent: "You",
      kind: "human",
      method: "Preview, edit and approve",
      input: "PDF preview",
      output: "Approved letter version",
      guard: "Only an approved version can be attached.",
      scene: "gate",
      variant: "letter",
    },
  ],
};

const tailoring: Pipeline = {
  title: "Resume tailoring",
  summary:
    "Agents re-order and select your existing entries for one job. They choose from your facts by ID, so wording is never invented.",
  agents: ["tailoring"],
  steps: [
    {
      id: "relevance",
      title: "Analyse",
      agent: "Resume Relevance Analysis Agent",
      kind: "llm",
      method: "Ranks your entries against the job (match + gap context)",
      input: "Profile entries + job",
      output: "Prioritised entry IDs with reasons",
      guard: "A missing skill is never turned into a claimed skill.",
      scene: "compare",
      variant: "tailor",
    },
    {
      id: "tailoring",
      title: "Tailor",
      agent: "Resume Content Tailoring Agent",
      kind: "llm",
      method: "Picks summary, entries, bullets and section order by ID",
      input: "Prioritised catalogue",
      output: "Tailored structure",
      guard: "Bullets are selected, not rewritten.",
      scene: "diff",
    },
    {
      id: "validation",
      title: "Validate",
      agent: "Resume Validation Agent",
      kind: "llm",
      method: "Audits IDs, duplicates and missing sections",
      input: "Proposed structure",
      output: "Validated or repaired version",
      guard: "Unknown IDs are rejected.",
      scene: "checks",
      variant: "tailor",
    },
    {
      id: "render",
      title: "Render",
      agent: "LaTeX renderer",
      kind: "local",
      method: "Compile to PDF with quality check",
      input: "Validated version",
      output: "Tailored resume PDF",
      guard: "Your original resume is never modified.",
      scene: "compile",
      variant: "resume",
    },
  ],
};

const applications: Pipeline = {
  title: "Application crew",
  summary:
    "Six agents prepare an application together. They can map, check and pre-fill, but submitting always waits for your approval.",
  agents: ["application"],
  steps: [
    {
      id: "prepare",
      title: "Prepare",
      agent: "Application Preparation Agent",
      kind: "llm",
      method: "Classifies every field: safe / needs you / unavailable",
      input: "Form schema + confirmed profile",
      output: "Field classification",
      guard: "Sensitive answers always need your confirmation.",
      scene: "form",
      variant: "classify",
    },
    {
      id: "map",
      title: "Map fields",
      agent: "Application Form Mapping Agent",
      kind: "llm",
      method: "Matches form fields to profile facts",
      input: "Classified fields",
      output: "Field → fact mappings",
      guard: "Never invents a value.",
      scene: "form",
      variant: "map",
    },
    {
      id: "documents",
      title: "Documents",
      agent: "Document Selection Agent",
      kind: "llm",
      method: "Recommends a confirmed resume / letter",
      input: "Your approved documents",
      output: "Recommended attachments",
      guard: "Cannot attach or generate a document itself.",
      scene: "form",
      variant: "documents",
    },
    {
      id: "mcp",
      title: "MCP",
      agent: "MCP Application Interaction Agent",
      kind: "llm",
      method: "Discovers the application portal's tools via MCP",
      input: "Portal tool list",
      output: "Pre-fill plan",
      guard: "Can never call a submit tool.",
      scene: "mcp",
    },
    {
      id: "tracking",
      title: "Track",
      agent: "Application Tracking Agent",
      kind: "llm",
      method: "Job identity and duplicate protection",
      input: "Application record",
      output: "Lifecycle status",
      guard: "Proposes status; does not write it.",
      scene: "track",
    },
    {
      id: "validate",
      title: "Validate",
      agent: "Application Validation Agent",
      kind: "llm",
      method: "Independent audit of every proposal",
      input: "All agent proposals",
      output: "Issues or clean bill",
      guard: "Blocks unsupported IDs and sensitive inference.",
      scene: "checks",
      variant: "application",
    },
    {
      id: "approve",
      title: "You submit",
      agent: "You",
      kind: "human",
      method: "Review the preview, then approve",
      input: "Validated preview",
      output: "Submitted / handed off",
      guard: "Submission is impossible without your approval.",
      scene: "gate",
      variant: "application",
    },
  ],
};

const journeyStep = (
  id: string,
  title: string,
  agent: string,
  kind: StepKind,
  method: string,
  output: string,
  guard: string,
): Step => ({
  id,
  title,
  agent,
  kind,
  method,
  input: "One selected job + your confirmed profile",
  output,
  guard,
  scene: "journey",
});

const opportunities: Pipeline = {
  title: "One job, every step",
  summary:
    "The job workspace chains every module for a single job, carrying the same frozen profile and job snapshot through each stage.",
  agents: ["ranking", "gap", "tailoring", "cover", "application"],
  steps: [
    journeyStep(
      "match",
      "Match",
      "Hybrid Ranking Agent",
      "model",
      "Weighted score + reasons",
      "Why this job fits",
      "Scores are deterministic.",
    ),
    journeyStep(
      "gaps",
      "Gaps",
      "Skill Gap Agents",
      "model",
      "Requirement comparison",
      "What is missing",
      "Gaps never change your facts.",
    ),
    journeyStep(
      "tailor",
      "Resume",
      "Resume Tailoring crew",
      "llm",
      "Select & order your entries",
      "Tailored resume",
      "Selection by ID only.",
    ),
    journeyStep(
      "letter",
      "Letter",
      "Cover Letter crew",
      "llm",
      "Evidence-linked writing",
      "Cover letter",
      "Every claim is sourced.",
    ),
    journeyStep(
      "apply",
      "Apply",
      "Application crew",
      "llm",
      "Map, check, pre-fill",
      "Application preview",
      "Submit needs your approval.",
    ),
    journeyStep(
      "track",
      "Track",
      "Application Tracking Agent",
      "local",
      "Status, interviews, follow-ups",
      "Lifecycle timeline",
      "Duplicate-protected.",
    ),
  ],
};

const systemStep = (
  id: string,
  title: string,
  agent: string,
  kind: StepKind,
  method: string,
  output: string,
): Step => ({
  id,
  title,
  agent,
  kind,
  method,
  input: "Output of the previous stage",
  output,
  guard: "Each stage reads an immutable snapshot and publishes atomically.",
  scene: "system",
});

const dashboard: Pipeline = {
  title: "Career orchestrator",
  summary:
    "Ascendra is a chain of CrewAI flows. Each one hands a validated, immutable result to the next, and you stay in control at every gate.",
  agents: ["resume", "search", "ranking", "gap", "tailoring", "cover", "application"],
  steps: [
    systemStep(
      "resume",
      "Resume",
      "Resume Intelligence crew",
      "llm",
      "Parse, extract, validate",
      "Source-linked facts",
    ),
    systemStep("profile", "Profile", "You", "human", "Confirm facts", "Frozen profile revision"),
    systemStep(
      "match",
      "Match",
      "Matching flow",
      "model",
      "Retrieve, score, calibrate",
      "Ranked jobs",
    ),
    systemStep(
      "gaps",
      "Gaps",
      "Skill gap flow",
      "model",
      "Compare, prioritise",
      "Learning priorities",
    ),
    systemStep(
      "docs",
      "Documents",
      "Tailoring + Letter crews",
      "llm",
      "Select and write from evidence",
      "Job-specific documents",
    ),
    systemStep(
      "apply",
      "Apply",
      "Application crew",
      "llm",
      "Map, validate, pre-fill",
      "Approved application",
    ),
  ],
};

const settings: Pipeline = {
  title: "Your data boundary",
  summary:
    "What stays on this machine, what may leave it, and what happens when no AI provider is configured.",
  agents: [],
  steps: [
    {
      id: "session",
      title: "Session",
      agent: "Local browser session",
      kind: "local",
      method: "Signed session cookie for this browser",
      input: "Your browser",
      output: "Private workspace",
      guard: "No account or password is collected.",
      scene: "boundary",
      variant: "session",
    },
    {
      id: "storage",
      title: "Storage",
      agent: "Local database",
      kind: "local",
      method: "SQLite + private document folder",
      input: "Profile, documents, runs",
      output: "Data on this server only",
      guard: "Documents are never public.",
      scene: "boundary",
      variant: "storage",
    },
    {
      id: "consent",
      title: "Consent",
      agent: "Provider gateway",
      kind: "local",
      method: "Groq used only for runs you consent to",
      input: "Bounded text batches / images",
      output: "Structured, validated suggestions",
      guard: "API keys live on the backend only; images need explicit consent.",
      scene: "boundary",
      variant: "consent",
    },
    {
      id: "fallback",
      title: "Fallback",
      agent: "Local engines",
      kind: "local",
      method: "Deterministic parsing, TF-IDF and rule-based guidance",
      input: "Same inputs",
      output: "Working results without AI",
      guard: "Fallbacks are always labelled, never disguised.",
      scene: "boundary",
      variant: "fallback",
    },
  ],
};

export const PIPELINES: Record<string, Pipeline> = {
  "/dashboard": dashboard,
  "/profile": profile,
  "/documents": documents,
  "/opportunities": opportunities,
  "/applications": applications,
  "/jobs": jobs,
  "/matches": matches,
  "/skill-gaps": skillGaps,
  "/cover-letters": coverLetters,
  "/resume-tailoring": tailoring,
  "/settings": settings,
};

export const KIND_LABEL: Record<StepKind, string> = {
  local: "Local code",
  model: "Algorithm",
  llm: "AI agent",
  human: "You",
};
