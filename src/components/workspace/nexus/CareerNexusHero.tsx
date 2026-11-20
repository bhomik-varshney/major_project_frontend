import { useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  FileCheck2,
  GraduationCap,
  Layers3,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import type { Profile, Summary } from "@/services/api/types";
import { Panel } from "../shared";
import { ContextPopover } from "./ContextPopover";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

type Dimension = {
  id: string;
  label: string;
  value: string;
  icon: LucideIcon;
  items: { title: string; detail?: string }[];
  to: "/profile" | "/applications";
  empty: string;
};

function NexusNode({
  node,
  index,
  onSelect,
}: {
  node: Dimension;
  index: number;
  onSelect: () => void;
}) {
  return (
    <button
      className={`nexus-node nexus-node-${index}`}
      onClick={onSelect}
      aria-label={`Explore ${node.label}`}
      aria-haspopup="dialog"
    >
      <span className="nexus-node-icon">
        <node.icon size={19} />
      </span>
      <span className="nexus-node-copy">
        <strong>{node.label}</strong>
        <small>{node.value}</small>
      </span>
    </button>
  );
}

export function CareerNexusHero({
  summary,
  profile,
  applicationCount,
  profileUnavailable,
}: {
  summary: Summary;
  profile: Profile | null | undefined;
  applicationCount: number | null;
  profileUnavailable: boolean;
}) {
  const [selected, setSelected] = useState<Dimension>();
  const name = profile?.name || summary.candidate_name || "Your career identity";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("");
  const dimensions: Dimension[] = [
    {
      id: "skills",
      label: "Skills",
      value: `${summary.profile_skill_count} in your profile`,
      icon: Sparkles,
      to: "/profile",
      empty: "Add skills to start connecting your strengths.",
      items: (profile?.skills || []).map((title) => ({ title })),
    },
    {
      id: "experience",
      label: "Experience",
      value: profile ? plural(profile.experience.length, "experience") : "Not available yet",
      icon: BriefcaseBusiness,
      to: "/profile",
      empty: "Add your internships and work experience.",
      items: (profile?.experience || []).map((e) => ({
        title: e.organization,
        detail: [e.role, e.period, e.description].filter(Boolean).join(" · "),
      })),
    },
    {
      id: "roles",
      label: "Target roles",
      value: profile?.preferred_roles[0] || "Choose your direction",
      icon: Target,
      to: "/profile",
      empty: "No preferred role recorded. Choose your interests in your profile.",
      items: (profile?.preferred_roles || []).map((title) => ({ title })),
    },
    {
      id: "applications",
      label: "Applications",
      value:
        applicationCount === null ? "Not available yet" : `${applicationCount} in your workspace`,
      icon: FileCheck2,
      to: "/applications",
      empty: "Prepare and track applications from your selected opportunities.",
      items: Object.entries(summary.application_status_summary || {}).map(([state, count]) => ({
        title: state.replaceAll("_", " "),
        detail: plural(count, "application"),
      })),
    },
    {
      id: "education",
      label: "Education",
      value: profile ? plural(profile.education.length, "record") : "Not available yet",
      icon: GraduationCap,
      to: "/profile",
      empty: "Add your education to complete the picture.",
      items: (profile?.education || []).map((e) => ({
        title: e.qualification,
        detail: [e.institution, e.period].filter(Boolean).join(" · "),
      })),
    },
    {
      id: "projects",
      label: "Projects",
      value: profile ? plural(profile.projects.length, "project") : "Not available yet",
      icon: Layers3,
      to: "/profile",
      empty: "Add a project that shows what you can do.",
      items: (profile?.projects || []).map((e) => ({ title: e.name, detail: e.description })),
    },
  ];
  return (
    <>
      <Panel light className="nexus-hero">
        <div className="nexus-hero-top">
          <p className="eyebrow">The foundation of your career</p>
          <span
            className={`nexus-verification ${summary.verification_state === "verified" ? "is-confirmed" : ""}`}
          >
            <Check size={12} />
            {summary.verification_state === "verified"
              ? "Facts confirmed"
              : "Profile review needed"}
          </span>
        </div>
        <div className="nexus-hero-heading">
          <div>
            <h2>{name}</h2>
            <p>
              {profile?.preferred_roles.join(" · ") || "Your direction starts with your profile."}
            </p>
          </div>
        </div>
        <div className="nexus-constellation" aria-label="Connected career dimensions">
          <svg
            className="nexus-orbits"
            viewBox="0 0 600 390"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <ellipse cx="300" cy="195" rx="177" ry="151" />
            <ellipse cx="300" cy="195" rx="116" ry="100" />
            {(
              [
                [300, 43],
                [510, 118],
                [510, 275],
                [300, 350],
                [90, 275],
                [90, 118],
              ] as [number, number][]
            ).map(([x, y], i) =>
              // Vertical spokes would cross the stacked node and centre labels.
              x === 300 ? null : (
                <g key={i}>
                  {/* Spokes start outside the centre label so they never cross its text. */}
                  <path d={`M${300 + (x - 300) * 0.46} ${195 + (y - 195) * 0.46} L${x} ${y}`} />
                  <circle cx={300 + (x - 300) * 0.72} cy={195 + (y - 195) * 0.72} r="2" />
                </g>
              ),
            )}
          </svg>
          <Link
            to="/profile"
            className="nexus-identity"
            aria-label={`Profile ${summary.profile_completion}% complete`}
            style={{ "--completion": `${summary.profile_completion}%` } as CSSProperties}
          >
            <span className="nexus-avatar">
              {summary.candidate_name ? initials : <Target size={30} />}
            </span>
            <strong>{summary.candidate_name?.split(" ")[0] || "You"}</strong>
            <span>{summary.profile_completion}% profile complete</span>
          </Link>
          {dimensions.map((node, index) => (
            <NexusNode key={node.id} node={node} index={index} onSelect={() => setSelected(node)} />
          ))}
        </div>
        <div className="nexus-hero-bottom">
          <span>
            {summary.extracted_skill_count
              ? `${summary.extracted_skill_count} reviewed from documents`
              : "Every dimension adds to your story."}
          </span>
          <Link to="/profile">
            {summary.profile_completion === 100
              ? "Review your profile"
              : "Continue building your profile"}
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </Panel>
      <ContextPopover
        title={selected?.label || "Career dimension"}
        description={
          summary.verification_state === "verified"
            ? "From your current confirmed profile and saved workspace."
            : "Saved profile facts. Review them before they power recommendations."
        }
        open={!!selected}
        onClose={() => setSelected(undefined)}
      >
        {profileUnavailable && selected?.to === "/profile" ? (
          <p>Profile details could not be loaded. Open your profile to retry.</p>
        ) : selected?.items.length ? (
          <ul className="nexus-detail-list">
            {selected.items.map((item, i) => (
              <li key={i}>
                <strong>{item.title}</strong>
                {item.detail && <p>{item.detail}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="nexus-muted">{selected?.empty}</p>
        )}
        <Link to={selected?.to || "/profile"} className="btn-rose">
          {selected?.to === "/applications" ? "Open applications" : "Open profile"}
          <ArrowUpRight size={14} />
        </Link>
      </ContextPopover>
    </>
  );
}
