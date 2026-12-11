import type { Application } from "@/services/api/application-types";

/** Steps of the per-job hub (Job workspace). */
export type HubStep = "fit" | "gaps" | "resume" | "letter" | "apply" | "track";
export const HUB_STEPS: HubStep[] = ["fit", "gaps", "resume", "letter", "apply", "track"];

const SUBMITTED = new Set([
  "submitted_by_user",
  "tracking_active",
  "recruiter_review",
  "assessment",
  "interview",
  "offer",
  "accepted",
  "rejected",
  "withdrawn",
  "closed",
  "cancelled",
]);

/** Where an application continues: its job in the hub, at Apply or Track. */
export function hubLink(app: Pick<Application, "id" | "job_id" | "status">) {
  return {
    to: "/opportunities" as const,
    search: {
      job: app.job_id,
      application: app.id,
      step: SUBMITTED.has(app.status) ? ("track" as const) : ("apply" as const),
    },
  };
}
