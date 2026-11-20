import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check } from "lucide-react";
import { formatDate } from "@/lib/workspace-date";
import type { Summary, Profile } from "@/services/api/types";
import type { MatchingRun } from "@/services/api/matching-types";
import type { GapRun } from "@/services/api/skill-gap-types";
import type { Application } from "@/services/api/application-types";

export function CareerTrajectory({
  summary,
  profile,
  match,
  gap,
  applications,
}: {
  summary: Summary;
  profile: Profile | null | undefined;
  match: MatchingRun | undefined;
  gap: GapRun | undefined;
  applications: Application[];
}) {
  const prepared = applications.find((a) => !!a.draft && !a.stale);
  const tracked = applications.find((a) =>
    [
      "tracking_active",
      "recruiter_review",
      "assessment",
      "interview",
      "offer",
      "rejected",
      "withdrawn",
      "closed",
      "submitted",
    ].includes(a.status),
  );
  const steps = [
    {
      label: "Profile verified",
      agent: "Resume Intelligence",
      done: summary.verification_state === "verified",
      active: false,
      date: profile?.verified_at,
      to: "/profile",
    },
    {
      label: "Opportunities discovered",
      agent: "Search & Ranking",
      done:
        !!match &&
        !match.stale &&
        ["completed", "partial"].includes(match.status) &&
        match.result_count > 0,
      active: !!match && !["completed", "partial", "failed", "cancelled"].includes(match.status),
      date: match?.completed_at,
      to: "/matches",
    },
    {
      label: "Skill gaps analyzed",
      agent: "Skill Gap Agent",
      done: !!gap && !gap.stale && ["completed", "partial", "needs_review"].includes(gap.status),
      active:
        !!gap &&
        !["completed", "partial", "needs_review", "failed", "cancelled"].includes(gap.status),
      date: gap?.completed_at,
      to: "/skill-gaps",
    },
    {
      label: "Application prepared",
      agent: "Application Preparation",
      done: !!prepared,
      active: applications.some((a) => a.operation_active),
      date: prepared?.updated_at,
      to: "/applications",
    },
    {
      label: "Application tracked",
      agent: "Application Tracking",
      done: !!tracked,
      active: false,
      date: tracked?.updated_at,
      to: "/applications",
    },
  ];
  return (
    <section className="nexus-trajectory" aria-labelledby="trajectory-title">
      <div className="nexus-section-header">
        <div>
          <p className="eyebrow">The story so far</p>
          <h2 id="trajectory-title">A little progress. A clearer direction.</h2>
        </div>
        <span className="nexus-meta">Your career trajectory</span>
      </div>
      <ol>
        {steps.map((step, index) => {
          const waiting = index > 0 && !step.done && !step.active && steps[index - 1]?.done;
          const status = step.done
            ? "Completed"
            : step.active
              ? "Active"
              : waiting
                ? "Waiting"
                : "Upcoming";
          return (
            <li key={step.label} data-state={status}>
              <span className="nexus-step-dot">
                {step.done ? <Check size={13} /> : String(index + 1).padStart(2, "0")}
              </span>
              <span className="nexus-meta">{status}</span>
              <h3>{step.label}</h3>
              <p>{step.agent}</p>
              <small>{step.date ? formatDate(step.date) : "No completion recorded"}</small>
              <Link to={step.to} className="nexus-text-link">
                {step.done ? "Review" : "Continue"}
                <ArrowUpRight size={12} />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
