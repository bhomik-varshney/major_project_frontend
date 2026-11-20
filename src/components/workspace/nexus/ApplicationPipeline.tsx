import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { api } from "@/services/api/client";
import type { Application } from "@/services/api/application-types";

const stages: { id: string; label: string; statuses: string[] }[] = [
  {
    id: "preparing",
    label: "Preparing",
    statuses: [
      "job_selected",
      "preparing",
      "prefilling",
      "partially_completed",
      "waiting_for_user",
      "external_site_unavailable",
      "unsupported_form",
    ],
  },
  {
    id: "review",
    label: "Your review",
    statuses: [
      "draft_ready",
      "needs_user_review",
      "approved_for_prefill",
      "prefill_complete",
      "needs_submission_approval",
    ],
  },
  {
    id: "submitted",
    label: "Submitted",
    statuses: ["submitted_by_user", "tracking_active", "recruiter_review", "assessment"],
  },
  {
    id: "outcome",
    label: "Interview & outcome",
    statuses: [
      "interview",
      "offer",
      "accepted",
      "rejected",
      "withdrawn",
      "closed",
      "cancelled",
      "failed",
      "duplicate_application",
    ],
  },
];

const label = (status: string) => {
  const text = status.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Application stages derived from saved records; there is no drag and drop because stages follow real actions. */
export function ApplicationPipeline({
  applications,
  total,
}: {
  applications: Application[];
  total: number | undefined;
}) {
  const saved = useQuery({
    queryKey: ["nexus", "bookmarks"],
    queryFn: ({ signal }) => api.bookmarks(signal),
  });
  const withApplication = new Set(applications.map((a) => a.job_id));
  const savedOnly = (saved.data || []).filter((b) => !withApplication.has(b.job.id));
  return (
    <section className="nexus-pipeline" aria-labelledby="pipeline-title">
      <div className="nexus-section-header">
        <div>
          <p className="eyebrow">Applications</p>
          <h2 id="pipeline-title">Your application pipeline.</h2>
        </div>
        <span className="nexus-meta">
          Stages move when you act, never on their own
          {total && total > applications.length
            ? ` · showing the latest ${applications.length} of ${total}`
            : ""}
        </span>
      </div>
      <div className="nexus-pipeline-board">
        <div className="nexus-pipeline-col">
          <h3>
            Saved <span>{savedOnly.length}</span>
          </h3>
          {savedOnly.slice(0, 4).map((b) => (
            <Link
              key={b.job.id}
              to="/opportunities"
              search={{ job: b.job.id }}
              className="nexus-pipeline-card"
            >
              <strong>{b.job.title}</strong>
              <span>{b.job.company}</span>
            </Link>
          ))}
          {!savedOnly.length && (
            <p className="nexus-pipeline-empty">Bookmark a match to keep it here.</p>
          )}
        </div>
        {stages.map((stage) => {
          const rows = applications.filter((a) => stage.statuses.includes(a.status));
          return (
            <div key={stage.id} className="nexus-pipeline-col" data-stage={stage.id}>
              <h3>
                {stage.label} <span>{rows.length}</span>
              </h3>
              {rows.slice(0, 4).map((a) => (
                <Link
                  key={a.id}
                  to="/applications"
                  search={{ application: a.id }}
                  className="nexus-pipeline-card"
                  data-stale={a.stale || undefined}
                >
                  <strong>{a.job.title}</strong>
                  <span>{a.job.company}</span>
                  <em>{a.stale ? "Needs fresh preparation" : label(a.status)}</em>
                </Link>
              ))}
              {rows.length > 4 && (
                <Link to="/applications" className="nexus-text-link">
                  {rows.length - 4} more
                  <ArrowUpRight size={12} />
                </Link>
              )}
              {!rows.length && <p className="nexus-pipeline-empty">None yet</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
