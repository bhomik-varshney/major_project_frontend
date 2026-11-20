export type AgentState =
  | "Idle"
  | "Queued"
  | "Active"
  | "Waiting for approval"
  | "Completed"
  | "Failed"
  | "Retrying"
  | "Cancelled";
export type ObservatoryAgent = {
  id: string;
  name: string;
  status: AgentState;
  task: string;
  progress: number | null;
  updated_at: string | null;
  run_id: string | null;
  source: string;
  href: string;
  error_code?: string;
  events: { type: string; message: string; timestamp: string | null }[];
};
export type ObservatorySnapshot = {
  agents: ObservatoryAgent[];
  transport: string;
  progress_policy: string;
};
