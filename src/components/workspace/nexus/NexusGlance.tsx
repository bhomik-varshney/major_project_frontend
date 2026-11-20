import { Link } from "@tanstack/react-router";
import { BadgeCheck, CheckCheck, Sparkles, Target, UserRound, type LucideIcon } from "lucide-react";
import type { Summary } from "@/services/api/types";

type Stat = {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  to: "/profile" | "/matches" | "/skill-gaps" | "/applications";
  tone?: "good" | "attention" | undefined;
};

/** At-a-glance counts derived only from the saved dashboard summary. */
export function NexusGlance({
  summary,
  applicationCount,
}: {
  summary: Summary;
  applicationCount: number | null;
}) {
  const verified = summary.verification_state === "verified";
  const stats: Stat[] = [
    {
      label: "Profile",
      value: `${summary.profile_completion}%`,
      detail: verified ? "Facts confirmed by you" : "Review needed before matching",
      icon: UserRound,
      to: "/profile",
      tone: verified ? "good" : "attention",
    },
    {
      label: "Skills in profile",
      value: String(summary.profile_skill_count),
      detail: summary.extracted_skill_count
        ? `${summary.extracted_skill_count} confirmed from your documents`
        : "Entered or confirmed by you",
      icon: BadgeCheck,
      to: "/profile",
    },
    {
      label: "Recommendations",
      value: summary.recommended_job_count == null ? "—" : String(summary.recommended_job_count),
      detail: summary.matching_stale
        ? "Out of date: profile changed"
        : summary.recommended_job_count == null
          ? "Run matching to discover roles"
          : "From your latest matching run",
      icon: Target,
      to: "/matches",
      tone: summary.matching_stale ? "attention" : undefined,
    },
    {
      label: "Skill gaps",
      value: summary.skill_gap_count == null ? "—" : String(summary.skill_gap_count),
      detail:
        summary.skill_gap_count == null ? "No current analysis yet" : "From your latest analysis",
      icon: Sparkles,
      to: "/skill-gaps",
    },
    {
      label: "Applications",
      value: applicationCount == null ? "—" : String(applicationCount),
      detail: summary.pending_approval_count
        ? `${summary.pending_approval_count} awaiting your review`
        : "No reviews waiting",
      icon: CheckCheck,
      to: "/applications",
      tone: summary.pending_approval_count ? "attention" : undefined,
    },
  ];
  return (
    <section className="nexus-glance" aria-label="Your workspace at a glance">
      {stats.map((stat) => (
        <Link key={stat.label} to={stat.to} className="nexus-glance-item" data-tone={stat.tone}>
          <span className="nexus-glance-label">
            <stat.icon size={15} aria-hidden="true" />
            {stat.label}
          </span>
          <strong>{stat.value}</strong>
          <span className="nexus-glance-detail">{stat.detail}</span>
        </Link>
      ))}
    </section>
  );
}
