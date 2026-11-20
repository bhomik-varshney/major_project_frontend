import { Link } from "@tanstack/react-router";
import { ArrowRight, MoveUpRight, Sparkles } from "lucide-react";
import type { Summary } from "@/services/api/types";
import type { Gap } from "@/services/api/skill-gap-types";
import { Panel } from "../shared";

export function NextBestMove({
  summary,
  gaps,
  gapError,
}: {
  summary: Summary;
  gaps: Gap[];
  gapError: boolean;
}) {
  const top = [...gaps].sort((a, b) => b.priority_score - a.priority_score)[0];
  const confirmed = summary.verification_state === "verified";
  const title = !confirmed
    ? "Build a foundation you can trust."
    : top
      ? `Put ${top.skill} on your learning horizon.`
      : summary.pending_approval_count
        ? "Your next move is ready for a review."
        : summary.recommended_job_count
          ? "Turn a promising match into a next step."
          : "Discover where your strengths could take you.";
  const detail = !confirmed
    ? "Review your profile and confirm the facts. Your agents will use those facts to find relevant opportunities."
    : top
      ? `${top.priority} priority in your saved analysis. It appears in ${top.affected_count} ${top.affected_count === 1 ? "opportunity" : "opportunities"}${
          top.required_count
            ? `, and ${top.required_count} ${top.required_count === 1 ? "lists" : "list"} it as a required skill`
            : ", though none list it as a required skill"
        }. Review the supporting evidence and learning guidance before choosing your next step.`
      : summary.pending_approval_count
        ? `${summary.pending_approval_count} application reviews are waiting for your decision.`
        : gapError
          ? "Your saved skill-gap analysis could not be loaded. Explore matching jobs or open Skill gaps to retry."
          : summary.recommended_job_count
            ? "Explore the evidence behind your ranked opportunities, then choose a role to prepare for."
            : "Run job matching with your confirmed profile to find relevant opportunities. A skill-gap analysis can then guide your next learning step.";
  return (
    <Panel light className="nexus-next-move">
      <div className="nexus-section-label">
        <Sparkles size={14} />
        <span>Next best move</span>
      </div>
      <h2>{title}</h2>
      <p>{detail}</p>
      <div className="nexus-actions">
        {!confirmed ? (
          <Link to="/profile" className="btn-rose">
            Review your profile
            <ArrowRight size={14} />
          </Link>
        ) : (
          <Link
            to={top ? "/skill-gaps" : summary.pending_approval_count ? "/applications" : "/matches"}
            className="btn-rose"
          >
            {top
              ? "View skill gap"
              : summary.pending_approval_count
                ? "Review applications"
                : "Explore matching jobs"}
            <ArrowRight size={14} />
          </Link>
        )}
        <Link
          to={!top && !summary.pending_approval_count && confirmed ? "/skill-gaps" : "/matches"}
          className="nexus-text-link"
        >
          {!top && !summary.pending_approval_count && confirmed
            ? "View skill gap"
            : "Explore matching jobs"}
          <MoveUpRight size={13} />
        </Link>
        <Link to="/applications" className="nexus-text-link">
          Prepare an application
          <MoveUpRight size={13} />
        </Link>
      </div>
    </Panel>
  );
}
