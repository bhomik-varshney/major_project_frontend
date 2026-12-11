import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api/client";

const LIVE_EVENTS = new Set([
  "RUN_FINISHED",
  "RUN_ERROR",
  "FORM_OPEN",
  "TRANSACTION_STATE",
  "FORM_SUBMITTED",
  "PREVIEW_READY",
  "PREVIEW_GENERATING",
  "FIELD_PREFILL_PROGRESS",
  "UPLOAD_PROGRESS",
  "MCP_CONNECTION",
  "FORM_DISCOVERED",
  "RETRY",
  "USER_APPROVAL_REQUEST",
]);

/** One application record, kept fresh by its replayable AG-UI event stream. */
export function useApplication(id: string | undefined) {
  const client = useQueryClient();
  const record = useQuery({
    queryKey: ["application", id],
    queryFn: ({ signal }) => api.application(id!, signal),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.operation_active ? 900 : 15_000),
  });
  const refresh = useRef(() => {});
  refresh.current = () => {
    void client.invalidateQueries({ queryKey: ["application", id] });
    void client.invalidateQueries({ queryKey: ["application-surface", id] });
    void client.invalidateQueries({ queryKey: ["application-timeline", id] });
    void client.invalidateQueries({ queryKey: ["applications"] });
    void client.invalidateQueries({ queryKey: ["opportunity"] });
    void client.invalidateQueries({ queryKey: ["career", "summary"] });
    void client.invalidateQueries({ queryKey: ["nexus"] });
  };
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let last = 0;
    void (async () => {
      try {
        do {
          await api.streamApplication(id, last, controller.signal, (event) => {
            if (event.seq <= last) return;
            last = event.seq;
            if (LIVE_EVENTS.has(event.type)) refresh.current();
          });
        } while (!controller.signal.aborted);
      } catch {
        /* polling above keeps the record current if the stream drops */
      }
    })();
    return () => controller.abort();
  }, [id]);
  return { record, refresh: () => refresh.current() };
}
