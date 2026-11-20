import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { api } from "@/services/api/client";
import { documentsQuery } from "@/services/api/queries";
import { formatDate } from "@/lib/workspace-date";
import type { Summary } from "@/services/api/types";
import type { MatchingRun } from "@/services/api/matching-types";
import { activeGap, readyGap, type Gap, type GapRun } from "@/services/api/skill-gap-types";
import type { Application } from "@/services/api/application-types";
import { ErrorNotice } from "../shared";
import type { useWorkspaceAction } from "./use-workspace-action";

type Tone = "approve" | "stale" | "due" | "review" | "running" | "next";
type Item = {
  id: string;
  tone: Tone;
  tag: string;
  title: string;
  detail: string;
  action?: ReactNode;
};

const finishedMatch = ["completed", "partial", "failed", "cancelled"];

function Spin({ label }: { label: string }) {
  return (
    <span className="nexus-inbox-running">
      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}

/** Everything that is waiting on the student, built only from saved workspace state. */
export function ActionInbox({
  summary,
  match,
  gap,
  gaps,
  applications,
  actions,
}: {
  summary: Summary;
  match: MatchingRun | undefined;
  gap: GapRun | undefined;
  gaps: Gap[];
  applications: Application[];
  actions: ReturnType<typeof useWorkspaceAction>;
}) {
  const documents = useQuery({ ...documentsQuery, refetchInterval: 15_000 });
  const schedule = useQuery({
    queryKey: ["nexus", "schedule"],
    queryFn: ({ signal }) => api.applicationSchedule(signal),
    refetchInterval: 30_000,
  });
  const items: Item[] = [];
  const verified = summary.verification_state === "verified";
  const button = (key: string, label: string, onClick: () => void, primary = false) =>
    actions.busy === key ? (
      <Spin label="Starting…" />
    ) : (
      <button
        type="button"
        className={primary ? "btn-rose" : "nexus-ghost-button"}
        onClick={onClick}
        disabled={!!actions.busy}
      >
        {label}
      </button>
    );
  const link = (to: string, label: string, search?: Record<string, string>) => (
    <Link to={to} {...(search ? { search } : {})} className="nexus-ghost-button">
      {label}
      <ArrowRight size={13} aria-hidden="true" />
    </Link>
  );

  if (!summary.profile_exists)
    items.push({
      id: "profile-create",
      tone: "next",
      tag: "Start",
      title: "Create your profile",
      detail: "Add your facts by hand or upload a resume. Every agent works from this profile.",
      action: link("/profile", "Create profile"),
    });
  else if (!verified)
    items.push({
      id: "profile-confirm",
      tone: "review",
      tag: "Confirm",
      title: "Confirm your profile facts",
      detail: "Matching, gap analysis and drafting use only facts you have confirmed.",
      action: link("/profile", "Review profile"),
    });

  for (const doc of documents.data || []) {
    if (doc.processing_status === "awaiting_review")
      items.push({
        id: `doc-${doc.id}`,
        tone: "review",
        tag: "Review",
        title: `Review details extracted from ${doc.filename}`,
        detail: "Extracted facts stay out of your profile until you confirm them.",
        action: link("/documents", "Review extraction"),
      });
    else if (["queued", "processing"].includes(doc.processing_status))
      items.push({
        id: `doc-${doc.id}`,
        tone: "running",
        tag: "Running",
        title: `Reading ${doc.filename}`,
        detail: "Resume Intelligence is extracting your details.",
      });
    else if (doc.processing_status === "uploaded")
      items.push({
        id: `doc-${doc.id}`,
        tone: "next",
        tag: "Next",
        title: `Extract details from ${doc.filename}`,
        detail: "Processing runs locally unless you choose AI processing for this file.",
        action: link("/documents", "Process document"),
      });
    else if (["failed", "needs_correction"].includes(doc.processing_status))
      items.push({
        id: `doc-${doc.id}`,
        tone: "stale",
        tag: doc.processing_status === "failed" ? "Failed" : "Correct",
        title: `${doc.filename} needs attention`,
        detail: "Open the document to retry processing or correct the extracted details.",
        action: link("/documents", "Open document"),
      });
  }

  if (verified) {
    if (!match)
      items.push({
        id: "match-first",
        tone: "next",
        tag: "Next",
        title: "Find jobs that fit your confirmed profile",
        detail:
          "Runs local matching on active listings with the default filters. AI review stays off.",
        action: button("match", "Find matches", actions.startMatching, true),
      });
    else if (!finishedMatch.includes(match.status))
      items.push({
        id: "match-running",
        tone: "running",
        tag: "Running",
        title: "Matching is in progress",
        detail: `Current stage: ${match.stage.replaceAll("_", " ") || match.status.replaceAll("_", " ")}.`,
      });
    else if (match.stale)
      items.push({
        id: "match-stale",
        tone: "stale",
        tag: "Stale",
        title: "Your matches are out of date",
        detail: "Your profile changed after the last run. Re-run it with the same filters.",
        action: button("match", "Re-run matching", () => actions.retryMatching(match.id), true),
      });
    else if (["failed", "cancelled"].includes(match.status))
      items.push({
        id: "match-failed",
        tone: "stale",
        tag: match.status === "failed" ? "Failed" : "Cancelled",
        title: "Your last matching run did not finish",
        detail: "Retry it with the same filters, or open My matches to change them.",
        action: button("match", "Retry matching", () => actions.retryMatching(match.id)),
      });

    const matchReady =
      !!match &&
      !match.stale &&
      ["completed", "partial"].includes(match.status) &&
      match.result_count > 0;
    if (gap && activeGap(gap.status))
      items.push({
        id: "gap-running",
        tone: "running",
        tag: "Running",
        title: "Skill-gap analysis is in progress",
        detail: `Current stage: ${gap.status.replaceAll("_", " ")}.`,
      });
    else if (gap && gap.stale)
      items.push({
        id: "gap-stale",
        tone: "stale",
        tag: "Stale",
        title: "Your skill-gap analysis is out of date",
        detail: "Recalculate it with your current confirmed facts.",
        action: button("gap", "Recalculate gaps", () => actions.retryGap(gap.id)),
      });
    else if (matchReady && (!gap || !readyGap(gap.status)))
      items.push({
        id: "gap-first",
        tone: "next",
        tag: "Next",
        title: "Check skill gaps across your top 10 matches",
        detail: "Finds the skills that appear most often in your best-fitting roles.",
        action: button("gap", "Analyse gaps", () => actions.startTopGaps(match!.id)),
      });
    const top = [...gaps].sort((a, b) => b.priority_score - a.priority_score)[0];
    if (top && gap && !gap.stale)
      items.push({
        id: "gap-top",
        tone: "next",
        tag: top.priority,
        title: `Top gap: ${top.skill}`,
        detail:
          gap.request["mode"] === "single"
            ? `From your latest analysis, which covered one job. ${top.required_count ? "Listed as a required skill." : "Listed as preferred or optional, not required."}`
            : `Appears in ${top.affected_count} of the analysed ${top.affected_count === 1 ? "role" : "roles"}${top.required_count ? `, required by ${top.required_count}` : ", never as a required skill"}.`,
        action: link("/skill-gaps", "See guidance", { gap: gap.id }),
      });
  }

  if (summary.pending_approval_count)
    items.push({
      id: "approvals",
      tone: "approve",
      tag: "Approve",
      title: `${summary.pending_approval_count} application ${summary.pending_approval_count === 1 ? "review is" : "reviews are"} waiting`,
      detail: "Nothing is sent until you approve the exact version shown.",
      action: link("/applications", "Review now"),
    });
  for (const app of applications.filter((a) => a.stale).slice(0, 2))
    items.push({
      id: `app-stale-${app.id}`,
      tone: "stale",
      tag: "Stale",
      title: `${app.job.title} needs fresh preparation`,
      detail: "Your profile changed after this application was prepared.",
      action: link("/applications", "Open application", { application: app.id }),
    });
  const due = (schedule.data || [])
    .filter((task) => !task.completed)
    .sort((a, b) => a.due_at.localeCompare(b.due_at))
    .slice(0, 3);
  for (const task of due) {
    const app = applications.find((a) => a.id === task.application_id);
    items.push({
      id: `task-${task.id}`,
      tone: "due",
      tag: "Due",
      title: task.title || task.text,
      detail: `${app ? `${app.job.title} · ` : ""}Due ${formatDate(task.due_at)}`,
      action: app
        ? button(
            `task-${task.id}`,
            "Mark done",
            () =>
              void actions.run(`task-${task.id}`, () =>
                api.completeApplicationTask(app.id, task.id, app.revision),
              ),
          )
        : link("/applications", "Open", { application: task.application_id }),
    });
  }

  return (
    <section className="career-panel nexus-inbox" aria-labelledby="inbox-title">
      <div className="nexus-panel-head">
        <div>
          <p className="eyebrow">Needs you</p>
          <h2 id="inbox-title">Your next actions</h2>
        </div>
        <span className="nexus-meta">
          {items.length ? `${items.length} ${items.length === 1 ? "item" : "items"}` : "All clear"}
        </span>
      </div>
      {actions.error ? <ErrorNotice error={actions.error} retry={actions.clearError} /> : null}
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.id} data-tone={item.tone}>
              <span className="nexus-inbox-tag">{item.tag}</span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
              </div>
              {item.action && <div className="nexus-inbox-action">{item.action}</div>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="nexus-inbox-clear">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <strong>You're all caught up.</strong>
            <p>New approvals, stale results and follow-ups will appear here.</p>
          </div>
        </div>
      )}
    </section>
  );
}
