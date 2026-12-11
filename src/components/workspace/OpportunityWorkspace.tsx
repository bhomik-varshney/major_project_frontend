import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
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
import type { Application } from "@/services/api/application-types";
import { ErrorNotice, LoadingCards, PageHeading } from "./shared";
import { useWorkspaceAction } from "./nexus/use-workspace-action";
import { Stepper, type StepItem } from "./kit";
import { HUB_STEPS, type HubStep } from "./hub";
import { ApplyStep } from "./apply/ApplyStep";
import { TrackStep } from "./apply/TrackStep";
import { StartApplication } from "./apply/StartApplication";
import { useApplication } from "./apply/useApplication";
import { CompanyLogo } from "./CompanyLogo";
import { ResumeStudio } from "./apply/ResumeStudio";
import { LetterStudio } from "./apply/LetterStudio";

const STEP_LABEL: Record<HubStep, string> = {
  fit: "Fit",
  gaps: "Gaps",
  resume: "Resume",
  letter: "Letter",
  apply: "Apply",
  track: "Track",
};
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

export function OpportunityWorkspace({
  job,
  run,
  application,
  step,
}: {
  job?: string;
  run?: string;
  application?: string;
  step?: HubStep;
}) {
  const actions = useWorkspaceAction();
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [selected, setSelected] = useState(job || "");
  // With a job open, the ranked list folds into a slim switcher so the job gets the width.
  const [listOpen, setListOpen] = useState(!job);
  const [tab, setTab] = useState<HubStep>(step || "fit");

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
  if (job && (!current || !readyMatch(current.status)))
    return (
      <>
        <Heading />
        <JobDetail
          runId={current?.id}
          jobId={job}
          initialApp={application}
          tab={tab}
          setTab={setTab}
          actions={actions}
        />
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
  const items = results.data?.items ?? [];
  const index = items.findIndex((m) => m.job.id === active);
  const open = (id: string) => {
    setSelected(id);
    setTab("fit");
    setListOpen(false);
  };
  return (
    <>
      {listOpen && <Heading />}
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
      {!listOpen && active && (
        <div className="ow-switcher" role="navigation" aria-label="Switch job">
          <button type="button" className="k-btn" onClick={() => setListOpen(true)}>
            <ChevronLeft size={14} /> All jobs
          </button>
          <span className="nexus-meta">
            {index >= 0
              ? `${(page - 1) * (results.data?.page_size ?? 0) + index + 1} of ${results.data?.total ?? current.result_count} ranked jobs`
              : "Saved job"}
          </span>
          <div className="ow-switcher-nav">
            <button
              type="button"
              className="k-icon-btn"
              aria-label="Previous job"
              disabled={index <= 0}
              onClick={() => open(items[index - 1]!.job.id)}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="k-icon-btn"
              aria-label="Next job"
              disabled={index < 0 || index >= items.length - 1}
              onClick={() => open(items[index + 1]!.job.id)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
      <div className={`ow-grid ${listOpen ? "" : "is-focused"}`}>
        <aside
          className="career-panel ow-list"
          aria-label="Ranked opportunities"
          hidden={!listOpen}
        >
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
                    onClick={() => open(m.job.id)}
                  >
                    <span className="ow-job-top">
                      <CompanyLogo company={m.job.company} size={30} />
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
            initialApp={active === job ? application : undefined}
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
      description="Everything for one job in one place: why it fits, what is missing, your tailored documents, the application form and its tracking. Listings are synthetic demonstration data."
    />
  );
}

function JobDetail({
  runId,
  jobId,
  initialApp,
  tab,
  setTab,
  actions,
}: {
  runId: string | undefined;
  jobId: string;
  initialApp?: string | undefined;
  tab: HubStep;
  setTab: (t: HubStep) => void;
  actions: ReturnType<typeof useWorkspaceAction>;
}) {
  const navigate = useNavigate();
  const detail = useQuery({
    queryKey: ["opportunity", "detail", runId, jobId],
    queryFn: ({ signal }) => api.matchingDetail(runId!, jobId, signal),
    enabled: !!runId,
    retry: false,
  });
  const bookmarks = useQuery({
    queryKey: ["opportunity", "bookmarks"],
    queryFn: ({ signal }) => api.bookmarks(signal),
  });
  // Without a matching run, a saved job still carries everything the header needs.
  const bookmarkJob = bookmarks.data?.find((b) => b.job.id === jobId)?.job;
  const title = detail.data?.recommendation.job.title || bookmarkJob?.title || "";
  const apps = useQuery({
    queryKey: ["opportunity", "applications", jobId, title],
    queryFn: ({ signal }) => api.applications(1, "", signal, title),
    enabled: !!title && !initialApp,
  });
  const [createdApp, setCreatedApp] = useState<string>();
  const appId = createdApp || initialApp || apps.data?.items.find((a) => a.job_id === jobId)?.id;
  const { record, refresh } = useApplication(appId);
  const app = record.data;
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

  const go = (next: HubStep) => {
    setTab(next);
    void navigate({
      to: "/opportunities",
      search: {
        job: jobId,
        ...(runId ? { run: runId } : {}),
        ...(appId ? { application: appId } : {}),
        step: next,
      },
      replace: true,
    });
  };

  const fromRun = detail.data?.recommendation;
  const matchUnavailable = !runId || detail.isError;
  if (detail.isPending && runId)
    return (
      <section className="career-panel ow-detail">
        <p className="nexus-meta">Loading this job…</p>
      </section>
    );
  const lookingUp = bookmarks.isPending || (!!title && !initialApp && apps.isPending);
  if (matchUnavailable && !appId && !bookmarkJob && !lookingUp)
    return (
      <section className="career-panel ow-empty">
        <h2>This job is not in your latest matching run</h2>
        <p>
          {detail.error instanceof ApiError && detail.error.status === 404
            ? "It may have been saved from an earlier run or filtered out. Re-run matching to see its fit."
            : "The job details could not be loaded."}
        </p>
        <Link to="/matches" className="nexus-text-link">
          Open My matches
          <ArrowUpRight size={13} />
        </Link>
      </section>
    );

  const head = fromRun
    ? {
        title: fromRun.job.title,
        company: fromRun.job.company,
        rank: `#${fromRun.rank} · `,
        meta: [
          fromRun.job.location || "Location not supplied",
          fromRun.job.location.toLowerCase().includes(fromRun.job.work_mode)
            ? ""
            : sentence(fromRun.job.work_mode),
          sentence(fromRun.job.employment_type),
          "Synthetic demo listing",
        ],
      }
    : app
      ? {
          title: app.job.title,
          company: app.job.company,
          rank: "",
          meta: [app.job.location, "Synthetic demo listing"],
        }
      : bookmarkJob
        ? {
            title: bookmarkJob.title,
            company: bookmarkJob.company,
            rank: "",
            meta: [bookmarkJob.location, "Saved job", "Synthetic demo listing"],
          }
        : null;
  if (!head)
    return (
      <section className="career-panel ow-detail">
        <p className="nexus-meta">Loading this job…</p>
      </section>
    );

  const saved = !!bookmarks.data?.some((b) => b.job.id === jobId);
  const latestResume = resumes.data?.[0];
  const latestLetter = letters.data?.[0];
  const doc = (status?: string): StepItem["state"] =>
    approvedDoc(status) ? "done" : status ? "now" : "todo";
  const submitted = !!app && submittedStatuses.includes(app.status);
  const stepState: Record<HubStep, StepItem["state"]> = {
    fit: fromRun ? "done" : "todo",
    gaps:
      gapRun && readyGap(gapRun.status) && !gapRun.stale
        ? "done"
        : gapRun && activeGap(gapRun.status)
          ? "now"
          : "todo",
    resume: doc(latestResume?.status),
    letter: doc(latestLetter?.status),
    apply: submitted ? "done" : app ? "now" : "todo",
    track: app?.milestones["tracking_started_at"] ? "now" : "todo",
  };
  const steps: StepItem[] = HUB_STEPS.map((id) => ({
    id,
    label: STEP_LABEL[id],
    state: stepState[id],
  }));
  const needsApp = (reason: string) => (
    <StartApplication
      jobId={jobId}
      runId={runId}
      reason={reason}
      onCreated={(id) => {
        setCreatedApp(id);
        void apps.refetch();
      }}
    />
  );

  return (
    <section className="career-panel ow-detail" aria-labelledby="ow-job-title">
      <div className="ow-detail-head">
        <div className="ow-detail-title">
          <CompanyLogo company={head.company} size={52} />
          <div>
            <p className="eyebrow">
              {head.rank}
              {head.company}
            </p>
            <h2 id="ow-job-title">{head.title}</h2>
            <p className="ow-detail-meta">
              <MapPin size={13} aria-hidden="true" />
              {head.meta.filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        <div className="ow-head-actions">
          {fromRun && (
            <div className="ow-head-score">
              <strong>{score(fromRun)}</strong>
              <span>
                {fromRun.match_percentage != null ? "match estimate" : "hybrid score / 100"}
              </span>
            </div>
          )}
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
      <Stepper
        label="Steps for this job"
        steps={steps}
        current={tab}
        onSelect={(id) => go(id as HubStep)}
      />
      <div className="ow-panel" role="region" aria-label={STEP_LABEL[tab]}>
        {tab === "fit" &&
          (fromRun ? (
            <FitPanel m={fromRun} />
          ) : (
            <p className="nexus-meta">Fit details need this job in your latest matching run.</p>
          ))}
        {tab === "gaps" &&
          (runId ? (
            <GapsPanel jobId={jobId} runId={runId} gapRun={gapRun} actions={actions} />
          ) : (
            <p className="nexus-meta">Run matching first to analyse gaps for this job.</p>
          ))}
        {tab === "resume" &&
          (app ? (
            <ResumeStudio app={app} onChange={refresh} />
          ) : (
            needsApp(
              "A tailored resume is made for one specific application, so start the application record first.",
            )
          ))}
        {tab === "letter" &&
          (app ? (
            <LetterStudio app={app} onChange={refresh} />
          ) : (
            needsApp(
              "A cover letter is written for one specific application, so start the application record first.",
            )
          ))}
        {tab === "apply" &&
          (record.isError ? (
            <ErrorNotice error={record.error} retry={() => void record.refetch()} />
          ) : app ? (
            <ApplyStep record={app} refresh={refresh} />
          ) : appId ? (
            <p className="nexus-meta">Loading application…</p>
          ) : (
            needsApp(
              "Creates a tracked application using the local demo portal. Fields are filled only from your confirmed facts, and nothing is sent to an employer.",
            )
          ))}
        {tab === "track" &&
          (app ? (
            <TrackStep record={app} refresh={refresh} />
          ) : (
            <p className="nexus-meta">The timeline starts when you create an application.</p>
          ))}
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
