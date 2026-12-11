import { createFileRoute } from "@tanstack/react-router";
import { OpportunityWorkspace } from "@/components/workspace/OpportunityWorkspace";
import { HUB_STEPS, type HubStep } from "@/components/workspace/hub";

type Search = { job?: string; run?: string; application?: string; step?: HubStep };

export const Route = createFileRoute("/_student/opportunities")({
  head: () => ({ meta: [{ title: "Job workspace — Ascendra" }] }),
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search["job"] === "string" ? { job: search["job"] } : {}),
    ...(typeof search["run"] === "string" ? { run: search["run"] } : {}),
    ...(typeof search["application"] === "string" ? { application: search["application"] } : {}),
    ...(HUB_STEPS.includes(search["step"] as HubStep) ? { step: search["step"] as HubStep } : {}),
  }),
  component: OpportunitiesRoute,
});

function OpportunitiesRoute() {
  const search = Route.useSearch();
  return (
    <div className="nexus-dashboard ow-page">
      <OpportunityWorkspace key={`${search.job ?? ""}:${search.application ?? ""}`} {...search} />
    </div>
  );
}
