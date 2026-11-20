import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";

/** Default local matching request, mirroring the My matches page defaults. AI review stays off. */
export const quickMatchingRequest = {
  filters: {
    location_scope: "compatible",
    category_scope: "family",
    availability: "active",
    skills: [],
  },
  minimum_score: 30,
  use_ai: false,
  allow_external_processing: false,
};

/**
 * Runs one workspace action at a time from summary surfaces (dashboard, opportunity workspace)
 * and refreshes every saved view that could reflect its result.
 */
export function useWorkspaceAction() {
  const cache = useQueryClient();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<unknown>();
  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
      for (const queryKey of [["nexus"], ["career"], ["applications"], ["opportunity"]])
        void cache.invalidateQueries({ queryKey });
    }
  }
  return {
    busy,
    error,
    clearError: () => setError(undefined),
    run,
    startMatching: () => run("match", () => api.startMatching(quickMatchingRequest)),
    retryMatching: (id: string) => run("match", () => api.retryMatching(id)),
    startTopGaps: (matchingRun: string) =>
      run("gap", () =>
        api.startGap({
          mode: "top_ranked",
          job_ids: [],
          matching_run_id: matchingRun,
          top_k: 10,
          filters: {},
          use_ai: false,
          allow_external_processing: false,
        }),
      ),
    retryGap: (id: string) => run("gap", () => api.retryGap(id)),
  };
}
