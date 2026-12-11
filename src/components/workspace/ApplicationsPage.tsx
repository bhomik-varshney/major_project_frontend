import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, CalendarClock, Compass, Search } from "lucide-react";
import { api } from "@/services/api/client";
import type { Application } from "@/services/api/application-types";
import { ErrorNotice, LoadingCards, PageHeading } from "./shared";
import { Spinner, StatusPill } from "./kit";
import { sentence, statusTone } from "./kit-utils";
import { hubLink } from "./hub";
import { CompanyLogo } from "./CompanyLogo";

/** Board columns, in the order an application moves through them. */
const COLUMNS: { id: string; title: string; hint: string; statuses: string[] }[] = [
  {
    id: "preparing",
    title: "Preparing",
    hint: "Form being mapped or reviewed",
    statuses: [
      "job_selected",
      "preparing",
      "needs_user_review",
      "draft_ready",
      "approved_for_prefill",
      "prefilling",
    ],
  },
  {
    id: "waiting",
    title: "Waiting for you",
    hint: "Needs your approval or a manual step",
    statuses: [
      "prefill_complete",
      "needs_submission_approval",
      "partially_completed",
      "waiting_for_user",
      "external_site_unavailable",
      "unsupported_form",
      "failed",
    ],
  },
  {
    id: "submitted",
    title: "Submitted",
    hint: "Recorded by you",
    statuses: ["submitted_by_user", "tracking_active", "recruiter_review", "assessment"],
  },
  {
    id: "interview",
    title: "Interviewing",
    hint: "In conversation",
    statuses: ["interview", "offer"],
  },
  {
    id: "closed",
    title: "Closed",
    hint: "Outcome reached",
    statuses: ["accepted", "rejected", "withdrawn", "closed", "cancelled"],
  },
];

/**
 * The tracker. Working on a single application happens in the job workspace;
 * this page shows where every application stands and what is due next.
 */
export function ApplicationsPage({
  job,
  run,
  application,
}: {
  job?: string;
  run?: string;
  application?: string;
}) {
  if (job || application) return <Forward job={job} run={run} application={application} />;
  return <Tracker />;
}

/** Old deep links (?job= / ?application=) now open the job workspace. */
function Forward({
  job,
  run,
  application,
}: {
  job?: string | undefined;
  run?: string | undefined;
  application?: string | undefined;
}) {
  const navigate = useNavigate();
  const record = useQuery({
    queryKey: ["application", application],
    queryFn: ({ signal }) => api.application(application!, signal),
    enabled: !!application,
  });
  useEffect(() => {
    if (application && record.data) void navigate({ ...hubLink(record.data), replace: true });
    else if (!application && job)
      void navigate({
        to: "/opportunities",
        search: { job, ...(run ? { run } : {}), step: "apply" },
        replace: true,
      });
  }, [application, job, run, record.data, navigate]);
  if (record.isError)
    return <ErrorNotice error={record.error} retry={() => void record.refetch()} />;
  return <Spinner label="Opening this job in your workspace…" />;
}

function Tracker() {
  const [search, setSearch] = useState("");
  const applications = useQuery({
    queryKey: ["applications", "board", search],
    queryFn: ({ signal }) => api.applications(1, "", signal, search, "updated"),
    refetchInterval: 8000,
  });
  const schedule = useQuery({
    queryKey: ["application-schedule"],
    queryFn: ({ signal }) => api.applicationSchedule(signal),
  });
  const items = applications.data?.items ?? [];
  const due = (schedule.data ?? []).filter((t) => !t.completed).slice(0, 6);
  const byId = new Map(items.map((a) => [a.id, a]));

  return (
    <>
      <PageHeading
        eyebrow="Your next step, reviewed"
        title="Your applications"
        description="Where every application stands. Open one to continue it in the job workspace: documents, the MCP application form and its tracking live there."
        action={
          <Link to="/opportunities" className="k-btn is-primary">
            <Compass size={14} /> Start from a job
          </Link>
        }
      />
      <div className="k-tracker-top">
        <label className="k-search">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search applications"
            placeholder="Search by job title or company"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <span className="k-subtle">
          {applications.data
            ? `${applications.data.total} application${applications.data.total === 1 ? "" : "s"}`
            : ""}
        </span>
      </div>

      {due.length > 0 && (
        <section className="k-card k-due" aria-label="Upcoming follow-ups and deadlines">
          <h2>Coming up</h2>
          <ul>
            {due.map((task) => {
              const app = byId.get(task.application_id);
              const body = (
                <>
                  <CalendarClock size={15} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <strong>{task.title}</strong>
                    <small>
                      {sentence(task.kind)} · {new Date(task.due_at).toLocaleString()}
                      {task.text ? ` · ${task.text}` : ""}
                    </small>
                  </span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </>
              );
              return (
                <li key={task.id}>
                  {app ? (
                    <Link {...hubLink(app)} className="k-due-item">
                      {body}
                    </Link>
                  ) : (
                    <Link
                      to="/applications"
                      search={{ application: task.application_id }}
                      className="k-due-item"
                    >
                      {body}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {applications.isPending ? (
        <LoadingCards />
      ) : applications.isError ? (
        <ErrorNotice error={applications.error} retry={() => void applications.refetch()} />
      ) : !items.length ? (
        <section className="k-empty">
          <h3>{search ? "No applications match this search" : "No applications yet"}</h3>
          <p>
            Pick a ranked job in the job workspace and start an application. It will appear here as
            it moves along.
          </p>
          <Link to="/opportunities" className="k-btn is-primary">
            Open the job workspace
          </Link>
        </section>
      ) : (
        <div className="k-board" aria-label="Application tracker">
          {COLUMNS.map((col) => {
            const cards = items.filter((a) => col.statuses.includes(a.status));
            return (
              <section key={col.id} className="k-column" aria-label={col.title}>
                <header>
                  <h2>{col.title}</h2>
                  <span>{cards.length}</span>
                </header>
                <p className="k-subtle">{col.hint}</p>
                <ul>
                  {cards.map((a) => (
                    <li key={a.id}>
                      <Link {...hubLink(a)} className="k-app-card">
                        <span className="k-app-card-head">
                          <CompanyLogo company={a.job.company} size={32} />
                          <span className="min-w-0">
                            <strong>{a.job.title}</strong>
                            <span className="k-subtle block">{a.job.company}</span>
                          </span>
                        </span>
                        <span className="k-app-card-foot">
                          <StatusPill tone={statusTone(a.status)}>{sentence(a.status)}</StatusPill>
                          {a.stale && <StatusPill tone="warn">Profile changed</StatusPill>}
                          {a.is_demo && <small>demo</small>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
