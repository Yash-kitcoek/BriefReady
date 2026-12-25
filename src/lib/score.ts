import { openDecisions } from "./review";
import type { Finding, Impact } from "./types";

/** The only place to tune the score. */
export const SCORE_WEIGHTS: Record<"missing" | "unclear", Record<Impact, number>> = {
  missing: { high: 12, medium: 7, low: 3 },
  unclear: { high: 5, medium: 3, low: 1 },
};
export const SCORE_BANDS = [
  { min: 85, label: "Ready for discussion" },
  { min: 65, label: "Minor clarification required" },
  { min: 40, label: "Significant clarification required" },
  { min: 0, label: "High scope uncertainty" },
];

export type Deduction = { finding: Finding; points: number };

/** Starts at 100 and subtracts once per open decision. Confirmed exclusions cost nothing. */
export function scoreScope(findings: Finding[]) {
  const deductions: Deduction[] = openDecisions(findings)
    .map((group) =>
      group
        .map((finding) => ({ finding, points: SCORE_WEIGHTS[finding.status === "missing" ? "missing" : "unclear"][finding.impact] }))
        .reduce((worst, d) => (d.points > worst.points ? d : worst)))
    .sort((a, b) => b.points - a.points);
  // Nothing stated means nothing is clear, however few gaps were listed.
  const nothingAgreed = !findings.some((f) => f.status === "confirmed");
  const raw = Math.max(0, 100 - deductions.reduce((sum, d) => sum + d.points, 0));
  const score = nothingAgreed ? Math.min(raw, 39) : raw;
  return { score, label: SCORE_BANDS.find((b) => score >= b.min)!.label, deductions, nothingAgreed };
}
