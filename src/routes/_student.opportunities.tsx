import { createFileRoute } from "@tanstack/react-router";
import { OpportunityWorkspace } from "@/components/workspace/OpportunityWorkspace";

export const Route = createFileRoute("/_student/opportunities")({
  head: () => ({ meta: [{ title: "Job workspace — Ascendra" }] }),
  validateSearch: (search: Record<string, unknown>): { job?: string; run?: string } => ({
    ...(typeof search["job"] === "string" ? { job: search["job"] } : {}),
    ...(typeof search["run"] === "string" ? { run: search["run"] } : {}),
  }),
  component: OpportunitiesRoute,
});

function OpportunitiesRoute() {
  const search = Route.useSearch();
  return (
    <div className="nexus-dashboard ow-page">
      <OpportunityWorkspace {...search} />
    </div>
  );
}
