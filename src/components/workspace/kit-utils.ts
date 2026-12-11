import type { Tone } from "./kit";
export const words = (value: string) => value.replaceAll("_", " ");
export const sentence = (value: string) => {
  const text = words(value);
  return text ? text[0]!.toUpperCase() + text.slice(1) : text;
};

const SUBMITTED_STATES = [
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
];

export function statusTone(status: string): Tone {
  if (["failed", "external_site_unavailable", "unsupported_form", "rejected"].includes(status))
    return "bad";
  if (["preparing", "prefilling"].includes(status)) return "active";
  if (
    [
      "needs_user_review",
      "waiting_for_user",
      "needs_submission_approval",
      "partially_completed",
      "draft_ready",
    ].includes(status)
  )
    return "warn";
  if (["approved_for_prefill", "prefill_complete", ...SUBMITTED_STATES].includes(status))
    return "good";
  return "neutral";
}

/** Saves a private blob (PDF, LaTeX source) through a temporary object URL. */
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
