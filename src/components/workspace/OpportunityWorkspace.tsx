import { useEffect, useState, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import { api, ApiError } from "@/services/api/client";
import { formatDate } from "@/lib/workspace-date";
import type { RankedMatch, ResultFilters } from "@/services/api/matching-types";
import { activeGap, readyGap, type GapRun } from "@/services/api/skill-gap-types";
import { ErrorNotice, LoadingCards, PageHeading } from "./shared";
import { useWorkspaceAction } from "./nexus/use-workspace-action";

type Tab = "fit" | "gaps" | "prepare" | "timeline";
const tabs: { id: Tab; label: string }[] = [
  { id: "fit", label: "Fit" },
  { id: "gaps", label: "Skill gaps" },
  { id: "prepare", label: "Prepare" },
  { id: "timeline", label: "Timeline" },
];
const readyMatch = (status?: string) => !!status && ["completed", "partial"].includes(status);
const submittedStatuses = [
  "submitted_by_user",
  "tracking_active",
  "recruiter_review",
  "assessment",
  "interview",
  "offer",
  "accepted",
  "rejected",
  "withdrawn",
  "closed",
];
const approvedDoc = (status?: string) => !!status && ["approved", "attached"].includes(status);
const score = (m: RankedMatch) =>
  m.match_percentage != null
    ? `${Number(m.match_percentage.toFixed(1))}%`
    : `${m.hybrid_score.toFixed(1)}`;
const pretty = (s: string) => s.replaceAll("_", " ");
const sentence = (s: string) => {
  const text = pretty(s);
  return text ? text[0]!.toUpperCase() + text.slice(1) : text;
};

export function OpportunityWorkspace({ job, run }: { job?: string; run?: string }) {
  const actions = useWorkspaceAction();
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [selected, setSelected] = useState(job || "");
  const [tab, setTab] = useState<Tab>("fit");

  const runs = useQuery({
    queryKey: ["opportunity", "runs"],
    queryFn: ({ signal }) => api.matchingRuns(signal),
    refetchInterval: (q) =>
      q.state.data?.[0] &&
      !["completed", "partial", "failed", "cancelled"].includes(q.state.data[0].status)
        ? 2000
        : 20_000,
  });
  const current = run ? runs.data?.find((r) => r.id === run) || runs.data?.[0] : runs.data?.[0];
  const filters: ResultFilters = {
    keyword,
    category: "",
    work_mode: "",
    skill: "",
    minimum_score: "",
    saved_only: savedOnly,
    sort: "hybrid",
  };
  const results = useQuery({
    queryKey: ["opportunity", "results", current?.id, page, keyword, savedOnly],
    queryFn: ({ signal }) => api.matchingResults(current!.id, filters, page, signal),
    enabled: readyMatch(current?.status),
  });
  const firstJob = results.data?.items[0]?.job.id;
  useEffect(() => {
    if (!selected && firstJob) setSelected(firstJob);
  }, [selected, firstJob]);
  const active = selected || firstJob || "";

  if (runs.isPending)
    return (
      <>
        <Heading />
        <LoadingCards />
      </>
    );
  if (runs.isError)
    return (
      <>
        <Heading />
        <ErrorNotice error={runs.error} retry={() => void runs.refetch()} />
      </>
    );
  if (!current || !readyMatch(current.status))
    return (
      <>
        <Heading />
        <section className="career-panel ow-empty">
          {current && !["failed", "cancelled"].includes(current.status) ? (
            <>
              <Loader2 className="animate-spin" size={22} aria-hidden="true" />
              <h2>Matching is running</h2>
              <p>
                Current stage: {pretty(current.stage || current.status)}. Your ranked jobs appear
                here when it finishes.
              </p>
            </>
          ) : (
            <>
              <h2>
                {current
                  ? "Your last matching run did not finish"
                  : "Start by finding your matches"}
              </h2>
              <p>
                The workspace lists jobs ranked against your confirmed profile. Run local matching
                with the default filters, or choose your own filters in My matches.
              </p>
              <div className="ow-actions">
                <button
                  type="button"
                  className="btn-rose"
                  disabled={!!actions.busy}
                  onClick={() =>
                    current ? actions.retryMatching(current.id) : actions.startMatching()
                  }
                >
                  {actions.busy ? "Starting…" : current ? "Retry matching" : "Find matches"}
                </button>
                <Link to="/matches" className="nexus-text-link">
                  Choose filters in My matches
                  <ArrowUpRight size={13} />
                </Link>
              </div>
              {actions.error ? <ErrorNotice error={actions.error} /> : null}
            </>
          )}
        </section>
      </>
    );

  const totalPages = results.data
    ? Math.max(1, Math.ceil(results.data.total / results.data.page_size))
    : 1;
  return (
    <>
      <Heading />
      {current.stale && (
        <div className="ow-banner" role="status">
          <span>These results come from an older version of your profile.</span>
          <button
            type="button"
            className="nexus-ghost-button"
            disabled={!!actions.busy}
            onClick={() => actions.retryMatching(current.id)}
          >
            {actions.busy === "match" ? "Starting…" : "Re-run matching"}
          </button>
        </div>
      )}
      <div className="ow-grid">
        <aside className="career-panel ow-list" aria-label="Ranked opportunities">
          <div className="ow-list-head">
            <strong>Ranked for you</strong>
            <span className="nexus-meta">
              {results.data?.total ?? current.result_count} jobs · {formatDate(current.created_at)}
            </span>
          </div>
          <label className="ow-search" htmlFor="ow-keyword">
            <Search size={14} aria-hidden="true" />
            <input
              id="ow-keyword"
              type="search"
              placeholder="Filter by title, company or skill"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="ow-check" htmlFor="ow-saved">
            <input
              id="ow-saved"
              type="checkbox"
              checked={savedOnly}
              onChange={(e) => {
                setSavedOnly(e.target.checked);
                setPage(1);
              }}
            />
            Saved jobs only
          </label>
          {results.isPending ? (
            <p className="nexus-meta">Loading ranked jobs…</p>
          ) : results.isError ? (
            <ErrorNotice error={results.error} retry={() => void results.refetch()} />
          ) : results.data.items.length ? (
            <ul>
              {results.data.items.map((m) => (
                <li key={m.job.id}>
                  <button
                    type="button"
                    className={`ow-job ${m.job.id === active ? "is-active" : ""}`}
                    aria-current={m.job.id === active ? "true" : undefined}
                    onClick={() => {
                      setSelected(m.job.id);
                      setTab("fit");
                    }}
                  >
                    <span className="ow-job-top">
                      <strong>{m.job.title}</strong>
                      <span className="ow-score">{score(m)}</span>
                    </span>
                    <span className="ow-job-meta">
                      #{m.rank} · {m.job.company} · {m.job.location || "Location not supplied"}
                    </span>
                    <span className="ow-bar" aria-hidden="true">
                      <i
                        style={{ width: `${Math.min(100, m.match_percentage ?? m.hybrid_score)}%` }}
                      />
                    </span>
                    {m.missing_required.length > 0 && (
                      <span className="ow-job-gap">
                        {m.missing_required.length} required{" "}
                        {m.missing_required.length === 1 ? "skill" : "skills"} missing
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nexus-meta">
              {savedOnly ? "No saved jobs in this run yet." : "No jobs match this filter."}
            </p>
          )}
          <div className="ow-pager">
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={15} />
            </button>
            <span className="nexus-meta">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </aside>
        {active ? (
          <JobDetail
            key={active}
            runId={current.id}
            jobId={active}
            tab={tab}
            setTab={setTab}
            actions={actions}
          />
        ) : (
          <section className="career-panel ow-empty">
            <h2>Select a job</h2>
            <p>Choose a job on the left to see its fit, gaps and preparation steps.</p>
          </section>
        )}
      </div>
    </>
  );
}

function Heading() {
  return (
    <PageHeading
      eyebrow="Job workspace"
      title="One job, every step."
      description="See why a job fits, check its skill gaps and prepare the application in one place. Listings are synthetic demonstration data."
    />
  );
}

function JobDetail({
  runId,
  jobId,
  tab,
  setTab,
  actions,
}: {
  runId: string;
  jobId: string;
  tab: Tab;
  setTab: (t: Tab) => void;
  actions: ReturnType<typeof useWorkspaceAction>;
}) {
  const detail = useQuery({
    queryKey: ["opportunity", "detail", runId, jobId],
    queryFn: ({ signal }) => api.matchingDetail(runId, jobId, signal),
    retry: false,
  });
  const bookmarks = useQuery({
    queryKey: ["opportunity", "bookmarks"],
    queryFn: ({ signal }) => api.bookmarks(signal),
  });
  const title = detail.data?.recommendation.job.title || "";
  const apps = useQuery({
    queryKey: ["opportunity", "applications", jobId, title],
    queryFn: ({ signal }) => api.applications(1, "", signal, title),
    enabled: !!title,
    refetchInterval: 8000,
  });
  const app = apps.data?.items.find((a) => a.job_id === jobId);
  const gapRuns = useQuery({
    queryKey: ["opportunity", "gap-runs"],
    queryFn: ({ signal }) => api.gapRuns(signal),
    refetchInterval: (q) => (q.state.data?.some((r) => activeGap(r.status)) ? 2500 : 20_000),
  });
  const gapRun: GapRun | undefined = gapRuns.data?.find(
    (r) =>
      r.request["mode"] === "single" &&
      Array.isArray(r.request["job_ids"]) &&
      (r.request["job_ids"] as string[]).includes(jobId),
  );
  const resumes = useQuery({
    queryKey: ["opportunity", "resumes", app?.id],
    queryFn: () => api.tailoredResumes(app!.id),
    enabled: !!app,
  });
  const letters = useQuery({
    queryKey: ["opportunity", "letters", app?.id],
    queryFn: () => api.coverLetters(app!.id),
    enabled: !!app,
  });

  if (detail.isPending)
    return (
      <section className="career-panel ow-detail">
        <p className="nexus-meta">Loading this job…</p>
      </section>
    );
  if (detail.isError)
    return (
      <section className="career-panel ow-empty">
        <h2>This job is not in your latest matching run</h2>
        <p>
          {detail.error instanceof ApiError && detail.error.status === 404
            ? "It may have been saved from an earlier run or filtered out. You can still prepare it in Applications."
            : "The job details could not be loaded."}
        </p>
        <Link to="/applications" search={{ job: jobId }} className="nexus-text-link">
          Open in Applications
          <ArrowUpRight size={13} />
        </Link>
      </section>
    );

  const m = detail.data.recommendation;
  const saved = !!bookmarks.data?.some((b) => b.job.id === jobId);
  const latestResume = resumes.data?.[0];
  const latestLetter = letters.data?.[0];
  const steps: { label: string; state: "done" | "now" | "todo" }[] = [
    { label: "Fit reviewed", state: "done" },
    {
      label: "Gaps checked",
      state:
        gapRun && readyGap(gapRun.status) && !gapRun.stale
          ? "done"
          : gapRun && activeGap(gapRun.status)
            ? "now"
            : "todo",
    },
    { label: "Application", state: app?.draft ? "done" : app ? "now" : "todo" },
    {
      label: "Tailored resume",
      state: approvedDoc(latestResume?.status) ? "done" : latestResume ? "now" : "todo",
    },
    {
      label: "Cover letter",
      state: approvedDoc(latestLetter?.status) ? "done" : latestLetter ? "now" : "todo",
    },
    { label: "Submitted", state: app && submittedStatuses.includes(app.status) ? "done" : "todo" },
  ];
  const onTabKey = (event: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === tab);
    if (event.key === "ArrowRight") setTab(tabs[(i + 1) % tabs.length]!.id);
    if (event.key === "ArrowLeft") setTab(tabs[(i + tabs.length - 1) % tabs.length]!.id);
  };

  return (
    <section className="career-panel ow-detail" aria-labelledby="ow-job-title">
      <div className="ow-detail-head">
        <div>
          <p className="eyebrow">
            #{m.rank} · {m.job.company}
          </p>
          <h2 id="ow-job-title">{m.job.title}</h2>
          <p className="ow-detail-meta">
            <MapPin size={13} aria-hidden="true" />
            {[
              m.job.location || "Location not supplied",
              m.job.location.toLowerCase().includes(m.job.work_mode)
                ? ""
                : sentence(m.job.work_mode),
              sentence(m.job.employment_type),
              "Synthetic demo listing",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="ow-head-actions">
          <div className="ow-head-score">
            <strong>{score(m)}</strong>
            <span>{m.match_percentage != null ? "match estimate" : "hybrid score / 100"}</span>
          </div>
          <button
            type="button"
            className="nexus-ghost-button"
            aria-pressed={saved}
            disabled={!!actions.busy}
            onClick={() => void actions.run("bookmark", () => api.bookmark(jobId, !saved))}
          >
            {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
            {saved ? "Saved" : "Save"}
          </button>
        </div>
      </div>
      <ol className="ow-progress" aria-label="Progress for this job">
        {steps.map((s) => (
          <li key={s.label} data-state={s.state}>
            <i aria-hidden="true" />
            <span>
              {s.state === "done" && <Check size={11} aria-hidden="true" />}
              {s.label}
            </span>
            <span className="sr-only">
              {s.state === "done" ? "done" : s.state === "now" ? "in progress" : "not started"}
            </span>
          </li>
        ))}
      </ol>
      <div className="ow-tabs" role="tablist" aria-label="Job sections" onKeyDown={onTabKey}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`ow-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`ow-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`ow-panel-${tab}`}
        aria-labelledby={`ow-tab-${tab}`}
        className="ow-panel"
      >
        {tab === "fit" && <FitPanel m={m} />}
        {tab === "gaps" && (
          <GapsPanel jobId={jobId} runId={runId} gapRun={gapRun} actions={actions} />
        )}
        {tab === "prepare" && (
          <PreparePanel
            jobId={jobId}
            runId={runId}
            app={app}
            appsLoading={apps.isPending}
            resumeStatus={latestResume?.status}
            letterStatus={latestLetter?.status}
            actions={actions}
          />
        )}
        {tab === "timeline" && <TimelinePanel appId={app?.id} />}
      </div>
      {actions.error ? <ErrorNotice error={actions.error} retry={actions.clearError} /> : null}
    </section>
  );
}

function FitPanel({ m }: { m: RankedMatch }) {
  const chips = [
    ...m.matched_required.map((s) => ({ s, kind: "have", note: "required" })),
    ...m.matched_preferred.map((s) => ({ s, kind: "have", note: "preferred" })),
    ...m.missing_required.map((s) => ({ s, kind: "miss-req", note: "required" })),
    ...m.missing_preferred.map((s) => ({ s, kind: "miss", note: "preferred" })),
  ];
  return (
    <div className="ow-fit">
      <div className="ow-fit-col">
        <h3>Skills against this job</h3>
        <div className="ow-chips">
          {chips.map(({ s, kind, note }, i) => (
            <span key={i} className="ow-chip" data-kind={kind} title={note}>
              {kind === "have" ? "✓ " : ""}
              {s.original}
              <small>{note}</small>
            </span>
          ))}
          {!chips.length && <p className="nexus-meta">This listing names no skills to compare.</p>}
        </div>
        <p className="nexus-meta">
          Missing means no matching skill is in your confirmed profile. It is not proof that you
          lack it.
        </p>
        {m.reasons.length > 0 && (
          <>
            <h3>Why it was ranked here</h3>
            <ul className="ow-reasons">
              {m.reasons.slice(0, 5).map((r) => (
                <li key={r.id}>{r.text}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="ow-fit-col">
        <h3>Score components</h3>
        <ul className="ow-components">
          {Object.entries(m.components).map(([name, c]) => (
            <li key={name}>
              <span>{pretty(name)}</span>
              <span className="ow-bar" aria-hidden="true">
                <i style={{ width: `${c.score ?? 0}%` }} />
              </span>
              <span className="ow-num" data-unknown={c.score === null || undefined}>
                {c.score === null ? "Unknown" : c.score.toFixed(0)}
              </span>
            </li>
          ))}
        </ul>
        <p className="nexus-meta">
          Hybrid {m.hybrid_score.toFixed(1)} · TF-IDF baseline {m.baseline_score.toFixed(1)}. A
          score measures fit evidence; it is not a hiring probability.
        </p>
        <Link to="/matches" className="nexus-text-link">
          Open the full matching audit
          <ArrowUpRight size={13} />
        </Link>
      </div>
    </div>
  );
}

function GapsPanel({
  jobId,
  runId,
  gapRun,
  actions,
}: {
  jobId: string;
  runId: string;
  gapRun: GapRun | undefined;
  actions: ReturnType<typeof useWorkspaceAction>;
}) {
  const ready = !!gapRun && readyGap(gapRun.status);
  const results = useQuery({
    queryKey: ["opportunity", "gap-results", gapRun?.id, gapRun?.status],
    queryFn: ({ signal }) => api.gapResults(gapRun!.id, 1, "", signal),
    enabled: ready,
  });
  const start = () =>
    void actions.run("gap-single", () =>
      api.startGap({
        mode: "single",
        job_ids: [jobId],
        matching_run_id: runId,
        top_k: 10,
        filters: {},
        use_ai: false,
        allow_external_processing: false,
      }),
    );
  if (gapRun && activeGap(gapRun.status))
    return (
      <p className="ow-running">
        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
        Analysing gaps for this job: {pretty(gapRun.status)}…
      </p>
    );
  if (!ready || gapRun.stale)
    return (
      <div className="ow-callout">
        <strong>
          {gapRun?.stale
            ? "This job's gap analysis is out of date."
            : "No skill-gap analysis for this job yet."}
        </strong>
        <p>
          Compares this job's requirements with your confirmed facts. It runs locally and never
          changes your profile.
        </p>
        <button type="button" className="btn-rose" disabled={!!actions.busy} onClick={start}>
          {actions.busy === "gap-single" ? "Starting…" : "Analyse gaps for this job"}
        </button>
      </div>
    );
  if (results.isPending) return <p className="nexus-meta">Loading gaps…</p>;
  if (results.isError)
    return <ErrorNotice error={results.error} retry={() => void results.refetch()} />;
  return (
    <div className="ow-gaps">
      {results.data.items.length ? (
        <ul>
          {results.data.items.map((g) => (
            <li key={g.id}>
              <div className="ow-gap-head">
                <strong>{g.skill}</strong>
                <span className="ow-priority" data-priority={g.priority}>
                  {g.priority}
                </span>
              </div>
              <p>{g.explanation || g.priority_reason}</p>
              {g.guidance[0] && <p className="ow-guidance">{g.guidance[0].text}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ow-callout">
          <strong>No gaps found.</strong> Every listed requirement has evidence in your confirmed
          profile.
        </p>
      )}
      <Link to="/skill-gaps" search={{ gap: gapRun.id }} className="nexus-text-link">
        Open the full analysis
        <ArrowUpRight size={13} />
      </Link>
    </div>
  );
}

function PreparePanel({
  jobId,
  runId,
  app,
  appsLoading,
  resumeStatus,
  letterStatus,
  actions,
}: {
  jobId: string;
  runId: string;
  app: import("@/services/api/application-types").Application | undefined;
  appsLoading: boolean;
  resumeStatus: string | undefined;
  letterStatus: string | undefined;
  actions: ReturnType<typeof useWorkspaceAction>;
}) {
  if (appsLoading) return <p className="nexus-meta">Checking for an existing application…</p>;
  if (!app)
    return (
      <div className="ow-callout">
        <strong>Start an application for this job</strong>
        <p>
          Creates a tracked application record using the local demo form. Fields are filled only
          from your confirmed facts, and nothing is sent to an employer.
        </p>
        <button
          type="button"
          className="btn-rose"
          disabled={!!actions.busy}
          onClick={() =>
            void actions.run("create-app", () =>
              api.createApplication({
                job_id: jobId,
                matching_run_id: runId,
                provider: "demo",
                demo_scenario: "standard",
                use_ai: false,
                allow_external_processing: false,
              }),
            )
          }
        >
          {actions.busy === "create-app" ? "Creating…" : "Create application"}
        </button>
      </div>
    );
  const rows: {
    title: string;
    status: string;
    to: "/applications" | "/resume-tailoring" | "/cover-letters";
    cta: string;
    done: boolean;
  }[] = [
    {
      title: "Application form",
      status: app.stale ? "Needs fresh preparation" : sentence(app.status),
      to: "/applications",
      cta: app.draft ? "Review application" : "Prepare form",
      done: !!app.draft && !app.stale,
    },
    {
      title: "Tailored resume",
      status: resumeStatus ? sentence(resumeStatus) : "Not started",
      to: "/resume-tailoring",
      cta: resumeStatus ? "Open resume" : "Tailor resume",
      done: approvedDoc(resumeStatus),
    },
    {
      title: "Cover letter",
      status: letterStatus ? sentence(letterStatus) : "Not started",
      to: "/cover-letters",
      cta: letterStatus ? "Open letter" : "Write cover letter",
      done: approvedDoc(letterStatus),
    },
  ];
  return (
    <div className="ow-prepare">
      <ul>
        {rows.map((r) => (
          <li key={r.title} data-done={r.done || undefined}>
            <span className="ow-prepare-dot" aria-hidden="true">
              {r.done ? <Check size={12} /> : null}
            </span>
            <div>
              <strong>{r.title}</strong>
              <p>{r.status}</p>
            </div>
            <Link
              to={r.to}
              search={{ application: app.id }}
              className={r.done ? "nexus-ghost-button" : "btn-rose"}
            >
              {r.cta}
              <ArrowUpRight size={13} />
            </Link>
          </li>
        ))}
      </ul>
      <p className="nexus-meta">
        Each document needs your approval of the exact version. Submission is recorded only when you
        report it yourself.
      </p>
    </div>
  );
}

function TimelinePanel({ appId }: { appId: string | undefined }) {
  const events = useQuery({
    queryKey: ["opportunity", "timeline", appId],
    queryFn: ({ signal }) => api.applicationTimeline(appId!, signal),
    enabled: !!appId,
  });
  if (!appId)
    return <p className="nexus-meta">The timeline starts when you create an application.</p>;
  if (events.isPending) return <p className="nexus-meta">Loading timeline…</p>;
  if (events.isError)
    return <ErrorNotice error={events.error} retry={() => void events.refetch()} />;
  const rows = [...events.data].reverse().slice(0, 12);
  return rows.length ? (
    <ol className="ow-timeline">
      {rows.map((e) => (
        <li key={e.seq}>
          <i aria-hidden="true" />
          <div>
            <strong>{pretty(e.type).toLowerCase()}</strong>
            <p>{e.payload.message || e.payload.text || pretty(e.payload.status || "")}</p>
            <time dateTime={e.created_at}>{formatDate(e.created_at)}</time>
          </div>
        </li>
      ))}
    </ol>
  ) : (
    <p className="nexus-meta">No events recorded yet.</p>
  );
}
