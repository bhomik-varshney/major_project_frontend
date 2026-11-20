import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  Check,
  CircleAlert,
  FileText,
  Layers3,
  Radio,
  Search,
  Sparkles,
  Target,
  WandSparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { ObservatoryAgent } from "@/services/api/observatory-types";
import { useObservatory } from "./use-career-nexus";
import { formatDate } from "@/lib/workspace-date";

const icons: Record<string, LucideIcon> = {
  resume: FileText,
  search: Search,
  ranking: Layers3,
  gap: Sparkles,
  application: Workflow,
  cover: WandSparkles,
  tailoring: FileText,
  orchestrator: Target,
};
export function AgentStatusCard({ agent, live }: { agent: ObservatoryAgent; live: boolean }) {
  const Icon = icons[agent.id] || Activity;
  return (
    <details className="nexus-agent" data-state={live ? agent.status : "last-known"}>
      <summary>
        <span className="nexus-agent-icon">
          <Icon size={16} />
        </span>
        <span className="nexus-agent-body">
          <span className="nexus-agent-heading">
            <strong>{agent.name}</strong>
            <span className="nexus-status">
              <i />
              {!live ? "Last known · " : ""}
              {agent.status}
            </span>
          </span>
          {agent.task.trim().toLowerCase() !== agent.status.toLowerCase() && (
            <span className="nexus-agent-task">{agent.task}</span>
          )}
          {agent.progress !== null && (
            <span className="nexus-progress">
              <progress max="100" value={agent.progress} aria-label={`${agent.name} progress`} />
              <span>{agent.progress}%</span>
            </span>
          )}
          <span className="nexus-agent-time">
            {agent.updated_at
              ? `Recorded ${formatDate(agent.updated_at)} · ${new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(agent.updated_at) ? agent.updated_at : `${agent.updated_at}Z`).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
              : "No activity yet"}
            <span>Details +</span>
          </span>
        </span>
      </summary>
      <div className="nexus-agent-events">
        <p className="nexus-meta">
          {agent.source === "application_ag_ui_events_and_saved_state"
            ? "AG-UI events + saved workflow state"
            : "Saved workflow state"}{" "}
          · {live ? "live updates" : "connection unavailable"}
        </p>
        {agent.error_code && <p className="nexus-error">{agent.error_code.replaceAll("_", " ")}</p>}
        {agent.events.length ? (
          <ol>
            {agent.events.map((event, i) => (
              <li key={i}>
                <i />
                <div>
                  <strong>{event.type.replaceAll("_", " ")}</strong>
                  <p>{event.message}</p>
                  {event.timestamp && (
                    <time dateTime={event.timestamp}>
                      {new Date(
                        /(?:Z|[+-]\d{2}:\d{2})$/.test(event.timestamp)
                          ? event.timestamp
                          : `${event.timestamp}Z`,
                      ).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </time>
                  )}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="nexus-muted">No event details have been recorded for this agent.</p>
        )}
        <Link to={agent.href} className="nexus-text-link">
          {agent.status === "Failed" ? "Review and retry in workflow" : "Review workflow"}
          <ArrowUpRight size={13} />
        </Link>
      </div>
    </details>
  );
}

export function AgentObservatory() {
  const { data, connection, receivedAt, error, refresh } = useObservatory();
  const live = connection === "Live";
  return (
    <section
      className="career-panel nexus-observatory"
      id="agent-observatory"
      aria-labelledby="observatory-title"
    >
      <div className="nexus-observatory-title">
        <span className="nexus-agent-symbol">
          <Radio size={17} />
        </span>
        <div>
          <p className="eyebrow">Your AI team</p>
          <h2 id="observatory-title">Agent Observatory</h2>
        </div>
      </div>
      <div className={`nexus-stream ${live ? "is-live" : ""}`} role="status">
        <span>
          <i />
          {live ? "Live state stream" : connection}
        </span>
        <button onClick={refresh} aria-label="Refresh agent state">
          Refresh
        </button>
      </div>
      <p className="nexus-observatory-note">A clear view of the work behind your next move.</p>
      {!live && (
        <p className="nexus-stream-note">
          {receivedAt
            ? `Last received ${new Date(receivedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}. Showing saved state while reconnecting.`
            : "Connecting to saved workflow state. No live activity is assumed."}
        </p>
      )}
      {data?.agents.map((agent) => (
        <AgentStatusCard key={agent.id} agent={agent} live={live} />
      ))}
      {!data && (
        <p className="nexus-empty">
          {error ? "Agent state is unavailable. Retry the connection." : "Loading your agents…"}
        </p>
      )}
      <div className="nexus-observatory-foot">
        <Check size={13} />
        <span>Actual runs. No simulated activity.</span>
        {error && <CircleAlert size={14} />}
      </div>
    </section>
  );
}
