import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ArrowRight, Circle } from "lucide-react";
import { ErrorNotice, LoadingCards, PageHeading } from "./shared";
import { formatDate } from "@/lib/workspace-date";
import { useCareerNexus } from "./nexus/use-career-nexus";
import { CareerNexusHero } from "./nexus/CareerNexusHero";
import { AgentObservatory } from "./nexus/AgentObservatory";
import { NextBestMove } from "./nexus/NextBestMove";
import { OpportunityOrbitCard } from "./nexus/OpportunityOrbitCard";
import { CareerTrajectory } from "./nexus/CareerTrajectory";

export function Dashboard() {
  const nexus = useCareerNexus();
  if (nexus.summary.isPending)
    return (
      <>
        <PageHeading
          eyebrow="Your career, in focus"
          title="Making room for your next step."
          description="Loading your saved workspace…"
        />
        <LoadingCards />
      </>
    );
  if (nexus.summary.isError)
    return (
      <>
        <PageHeading
          eyebrow="Your career, in focus"
          title="Let’s get you connected."
          description="Your workspace needs a connection to load your saved information."
        />
        <ErrorNotice error={nexus.summary.error} retry={() => void nexus.summary.refetch()} />
      </>
    );
  const data = nexus.summary.data;
  const apps = data.application_status_summary
    ? Object.values(data.application_status_summary).reduce((a, b) => a + b, 0)
    : null;
  const currentMatch =
    nexus.match && !nexus.match.stale && ["completed", "partial"].includes(nexus.match.status);
  const currentGap =
    nexus.gap &&
    !nexus.gap.stale &&
    ["completed", "partial", "needs_review"].includes(nexus.gap.status);
  const empty = nexus.match?.stale
    ? "Your profile has changed. Run matching again for current recommendations."
    : nexus.matches.isError
      ? "Your matching results could not be loaded. Open My matches to retry."
      : nexus.matching.isError
        ? "Matching history is unavailable. Open My matches to retry."
        : nexus.match && !["completed", "partial"].includes(nexus.match.status)
          ? `Your latest matching run is ${nexus.match.status.replaceAll("_", " ")}. Review its progress in My matches.`
          : currentMatch
            ? "No opportunities met the saved filters and score threshold. Review the matching audit to see why."
            : "Your next opportunity begins with a match. Compare your confirmed profile with the job library to discover your orbit.";
  return (
    <div className="nexus-dashboard">
      <div className="nexus-intro">
        <div>
          <p className="eyebrow">
            {data.candidate_name
              ? `Welcome back, ${data.candidate_name.split(" ")[0]}.`
              : "Your next chapter starts here."}
          </p>
          <h1>
            Your career, connected<span>.</span>
          </h1>
          <p className="nexus-intro-serif">
            More than a resume. A complete picture of your direction.
          </p>
          <p className="nexus-intro-copy">
            Your profile, opportunities, and AI team. All moving toward what comes next.
          </p>
        </div>
        <a href="#agent-observatory" className="nexus-text-link">
          Meet your AI team
          <ArrowUpRight size={14} />
        </a>
      </div>
      <div className="nexus-main-grid">
        <div className="nexus-primary">
          <CareerNexusHero
            summary={data}
            profile={nexus.profile.data}
            applicationCount={apps}
            profileUnavailable={nexus.profile.isError}
          />
          <NextBestMove
            summary={data}
            gaps={currentGap ? nexus.gapResults.data?.items || [] : []}
            gapError={nexus.gapResults.isError || nexus.gaps.isError}
          />
        </div>
        <AgentObservatory />
      </div>
      <section className="nexus-opportunities" aria-labelledby="orbit-title">
        <div className="nexus-section-header">
          <div>
            <p className="eyebrow">Possibility, with perspective</p>
            <h2 id="orbit-title">Opportunities in your orbit.</h2>
          </div>
          <Link to="/matches" className="nexus-text-link">
            Explore all matches
            <ArrowUpRight size={14} />
          </Link>
        </div>
        {currentMatch && nexus.matches.isPending ? (
          <p className="nexus-empty">Loading your ranked opportunities…</p>
        ) : currentMatch && nexus.matches.data?.items.length ? (
          <>
            <p className="nexus-meta mb-5">
              From your latest current matching run · {nexus.matches.data.total} recommendations ·{" "}
              {formatDate(nexus.match!.created_at)}
            </p>
            <div className="nexus-opportunity-grid">
              {nexus.matches.data.items.slice(0, 3).map((match) => (
                <OpportunityOrbitCard key={match.job.id} match={match} runId={nexus.match!.id} />
              ))}
            </div>
          </>
        ) : (
          <div className="nexus-empty nexus-empty-orbit">
            <span className="nexus-orbit-mark" aria-hidden="true">
              <Circle size={25} />
            </span>
            <div>
              <h3>Make room for the right possibility.</h3>
              <p>{empty}</p>
              <Link to="/matches" className="nexus-text-link">
                Find matching jobs
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </section>
      <CareerTrajectory
        summary={data}
        profile={nexus.profile.data}
        match={nexus.match}
        gap={nexus.gap}
        applications={nexus.applications.data?.items || []}
      />
      <section className="nexus-activity" aria-labelledby="activity-title">
        <div>
          <p className="eyebrow">Every step counts</p>
          <h2 id="activity-title">Your recent activity.</h2>
          <p className="nexus-muted">A record of the progress you’ve made.</p>
        </div>
        {data.recent_activity.length ? (
          <ol>
            {data.recent_activity.slice(0, 6).map((activity) => (
              <li key={activity.id}>
                <span />
                <p>{activity.message}</p>
                <time dateTime={activity.created_at}>{formatDate(activity.created_at)}</time>
              </li>
            ))}
          </ol>
        ) : (
          <div className="nexus-empty">
            <h3>A fresh start.</h3>
            <p>Your saved changes and uploads will appear here.</p>
          </div>
        )}
      </section>
    </div>
  );
}
