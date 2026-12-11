import type { Tone } from "./kit";

/**
 * The headline number everywhere is the transparent raw hybrid score (0–100).
 * The calibrated "match_percentage" is an experimental estimate from a small
 * synthetic fixture with only a few buckets, so it is shown only in the Why drawer.
 */
export type FitBand = { label: string; tone: Tone };

export function fitBand(score: number): FitBand {
  if (score >= 70) return { label: "Strong fit", tone: "good" };
  if (score >= 55) return { label: "Good fit", tone: "good" };
  if (score >= 40) return { label: "Partial fit", tone: "warn" };
  return { label: "Weak fit", tone: "neutral" };
}

export const fitScore = (score: number) => Math.round(score).toString();

/** "Top 3%" among the jobs ranked in this run; null when it would not be informative. */
export function topShare(rank: number, ranked: number) {
  if (!ranked || ranked < 20) return null;
  const pct = Math.max(1, Math.ceil((rank / ranked) * 100));
  return pct <= 50 ? `Top ${pct}%` : null;
}
