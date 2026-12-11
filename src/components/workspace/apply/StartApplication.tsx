import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { api } from "@/services/api/client";
import { ErrorNotice } from "../shared";

const SCENARIOS = [
  ["standard", "Standard form"],
  ["graduate", "Graduate form (education, links)"],
  ["partial", "Partial prefill"],
  ["upload_failure", "Upload failure"],
  ["authentication", "Portal needs sign-in"],
  ["unavailable", "Portal unavailable"],
  ["unsupported", "Unsupported control"],
  ["schema_change", "Form changes mid-way"],
] as const;

/** Creates the application record that tailored documents and the MCP form attach to. */
export function StartApplication({
  jobId,
  runId,
  onCreated,
  reason,
}: {
  jobId: string;
  runId?: string | undefined;
  onCreated: (id: string) => void;
  reason: string;
}) {
  const [scenario, setScenario] = useState("standard");
  const [useAI, setUseAI] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const readiness = useQuery({
    queryKey: ["application-readiness"],
    queryFn: ({ signal }) => api.applicationReadiness(signal),
    retry: false,
  });
  const ready = !!readiness.data?.can_prepare;

  async function create() {
    setBusy(true);
    setError(undefined);
    try {
      const created = await api.createApplication({
        job_id: jobId,
        ...(runId ? { matching_run_id: runId } : {}),
        provider: "demo",
        demo_scenario: scenario,
        use_ai: useAI,
        allow_external_processing: useAI,
      });
      onCreated(created.id);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="k-empty is-left">
      <h3>Start an application for this job</h3>
      <p>{reason}</p>
      {readiness.isError && (
        <ErrorNotice error={readiness.error} retry={() => void readiness.refetch()} />
      )}
      {readiness.data && !ready && (
        <p>
          {readiness.data.message}{" "}
          <Link to="/profile" className="text-accent underline">
            Confirm your profile first
          </Link>
        </p>
      )}
      <fieldset disabled={busy || !ready} className="k-form-grid mt-4">
        <label>
          Mock form scenario
          <select
            aria-label="Mock form scenario"
            className="k-input"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
          >
            {SCENARIOS.map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label className="k-check self-end">
          <input type="checkbox" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} />
          <span>
            Allow optional six-agent Groq review.
            <small className="block text-muted-foreground">
              Sends only field IDs, classifications and tool names. Your values and resume text stay
              local.
            </small>
          </span>
        </label>
        <div className="col-span-full">
          <button type="button" className="k-btn is-primary" onClick={() => void create()}>
            {busy ? "Creating…" : "Create application draft"}
          </button>
        </div>
      </fieldset>
      {error ? <ErrorNotice error={error} /> : null}
    </div>
  );
}
