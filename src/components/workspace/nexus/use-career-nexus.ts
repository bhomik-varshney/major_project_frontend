import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import { profileQuery, summaryQuery } from "@/services/api/queries";
import type { ObservatorySnapshot } from "@/services/api/observatory-types";

export function useCareerNexus() {
  const summary = useQuery({ ...summaryQuery, refetchInterval: 30_000 });
  const profile = useQuery(profileQuery);
  const matching = useQuery({
    queryKey: ["nexus", "matching"],
    queryFn: ({ signal }) => api.matchingRuns(signal),
    refetchInterval: 15_000,
  });
  const gaps = useQuery({
    queryKey: ["nexus", "gaps"],
    queryFn: ({ signal }) => api.gapRuns(signal),
    refetchInterval: 15_000,
  });
  const applications = useQuery({
    queryKey: ["nexus", "applications"],
    queryFn: ({ signal }) => api.applications(1, "", signal),
    refetchInterval: 15_000,
  });
  const match = matching.data?.[0];
  const gap = gaps.data?.[0];
  const matches = useQuery({
    queryKey: ["nexus", "matches", match?.id, match?.status, match?.stale],
    queryFn: ({ signal }) =>
      api.matchingResults(
        match!.id,
        {
          keyword: "",
          category: "",
          work_mode: "",
          skill: "",
          minimum_score: "",
          saved_only: false,
          sort: "hybrid",
        },
        1,
        signal,
      ),
    enabled: !!match && !match.stale && ["completed", "partial"].includes(match.status),
  });
  const gapResults = useQuery({
    queryKey: ["nexus", "gap-results", gap?.id, gap?.status, gap?.stale],
    queryFn: ({ signal }) => api.gapResults(gap!.id, 1, "", signal),
    enabled: !!gap && !gap.stale && ["completed", "partial", "needs_review"].includes(gap.status),
  });
  return { summary, profile, matching, gaps, applications, match, gap, matches, gapResults };
}

export function useObservatory() {
  const client = useQueryClient();
  const saved = useQuery({
    queryKey: ["nexus", "observatory"],
    queryFn: ({ signal }) => api.observatory(signal),
    retry: false,
    refetchInterval: 30_000,
  });
  const [live, setLive] = useState<ObservatorySnapshot>();
  const [connection, setConnection] = useState<"Connecting" | "Live" | "Reconnecting">(
    "Connecting",
  );
  const [receivedAt, setReceivedAt] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    const connect = async () => {
      try {
        await api.streamObservatory(
          controller.signal,
          (snapshot) => {
            setLive(snapshot);
            setReceivedAt(new Date().toISOString());
            attempts = 0;
            void client.invalidateQueries({ queryKey: ["nexus"] });
            void client.invalidateQueries({ queryKey: ["career", "summary"] });
            void client.invalidateQueries({ queryKey: ["career", "profile"] });
          },
          () => {
            setConnection("Live");
          },
        );
        if (!controller.signal.aborted) {
          setConnection("Reconnecting");
          timer = setTimeout(() => void connect(), 500);
        }
      } catch {
        if (!controller.signal.aborted) {
          setConnection("Reconnecting");
          timer = setTimeout(() => void connect(), Math.min(15_000, 1000 * 2 ** attempts++));
        }
      }
    };
    void connect();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [client]);
  return {
    data: connection === "Live" ? live || saved.data : saved.data || live,
    connection,
    receivedAt,
    error: saved.error,
    refresh: () => void saved.refetch(),
  };
}
