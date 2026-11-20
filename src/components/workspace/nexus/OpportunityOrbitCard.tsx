import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, Plus, ShieldCheck } from "lucide-react";
import type { RankedMatch } from "@/services/api/matching-types";
import { ContextPopover } from "./ContextPopover";

export function OpportunityOrbitCard({ match, runId }: { match: RankedMatch; runId: string }) {
  const [open, setOpen] = useState(false);
  const skills = match.matched_required.concat(match.matched_preferred);
  const pct = match.match_percentage;
  return (
    <article className="nexus-opportunity">
      <div className="nexus-opportunity-meta">
        <span>
          0{match.rank} / {match.job.company}
        </span>
        <span className="nexus-score">
          {pct != null
            ? `${Number(pct.toFixed(1))}% match`
            : `${match.hybrid_score.toFixed(1)} / 100 hybrid`}
        </span>
      </div>
      <h3>{match.job.title}</h3>
      <p className="nexus-location">
        <MapPin size={12} />
        {match.job.location || "Location not supplied"}
      </p>
      <div className="nexus-skill-tags">
        {skills.slice(0, 3).map((skill, i) => (
          <span key={i}>
            <ShieldCheck size={11} />
            {skill.original}
          </span>
        ))}
        {!skills.length && <span>No explicit skill overlap recorded</span>}
      </div>
      <p className="nexus-missing">
        {match.missing_required.length
          ? `To develop: ${match.missing_required
              .slice(0, 3)
              .map((s) => s.original)
              .join(", ")}`
          : "No missing required skills recorded."}
      </p>
      <div className="nexus-opportunity-source">
        {match.job.source === "seeded_mock"
          ? "Synthetic demo listing · not a live vacancy"
          : `Source: ${match.job.source} · Synthetic listing`}
      </div>
      <div className="nexus-opportunity-actions">
        <button className="nexus-text-link" onClick={() => setOpen(true)} aria-haspopup="dialog">
          Why this match?
          <Plus size={13} />
        </button>
        <Link
          to="/opportunities"
          search={{ job: match.job.id, run: runId }}
          className="nexus-text-link"
        >
          Work on this job
          <ArrowRight size={13} />
        </Link>
      </div>
      <ContextPopover
        title={match.job.title}
        description={`${match.job.company} · ${match.job.location}`}
        open={open}
        onClose={() => setOpen(false)}
      >
        <div className="nexus-detail-callout">
          <strong>
            {pct != null
              ? `${Number(pct.toFixed(1))}% match estimate`
              : `Hybrid score ${match.hybrid_score.toFixed(1)} / 100`}
          </strong>
          <p>{match.explanation || "Review the recorded score components below."}</p>
          {pct == null && (
            <small>
              This hybrid similarity score is not a calibrated probability of being hired.
            </small>
          )}
        </div>
        <h3>Matching profile evidence</h3>
        <ul className="nexus-detail-list">
          {skills.map((skill, i) => (
            <li key={i}>
              <strong>{skill.original}</strong>
              <p>
                Confirmed profile:{" "}
                {[...new Set(skill.candidate_evidence?.map((e) => e.original))].join(", ") ||
                  skill.original}
                {skill.reason ? ` · ${skill.reason}` : ""}
              </p>
            </li>
          ))}
        </ul>
        <h3>Missing requirements</h3>
        <p className="nexus-muted">
          {match.missing_required.map((s) => s.original).join(", ") || "None recorded."}
        </p>
        <h3>Location compatibility</h3>
        <p className="nexus-muted">
          {match.filter_evidence?.["location"]?.reason ||
            match.components["location"]?.reason ||
            "Location evidence is unavailable."}
        </p>
        <h3>Score explanation</h3>
        <ul className="nexus-detail-list">
          {Object.entries(match.components).map(([name, c]) => (
            <li key={name}>
              <strong>
                {name.replaceAll("_", " ")} ·{" "}
                {c.score === null ? "Unavailable" : c.score.toFixed(2)}
              </strong>
              <p>{c.reason}</p>
            </li>
          ))}
        </ul>
        <Link to="/matches" className="btn-rose">
          Open full matching audit
          <ArrowRight size={14} />
        </Link>
      </ContextPopover>
    </article>
  );
}
