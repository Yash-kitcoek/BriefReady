import type { Change, ChangeReview, Estimate, Finding } from "./types";

export const EMPTY_ESTIMATE: Estimate = { hours: {}, rate: 0, bufferPercent: 0, expenses: 0, currency: "USD", hoursPerDay: 8 };

export function calculateEstimate<T extends { id: string }>(items: T[], e: Estimate) {
  const hours = items.reduce((sum, i) => sum + (e.hours[i.id] ?? 0), 0);
  const bufferHours = (hours * e.bufferPercent) / 100;
  const work = hours * e.rate;
  const buffer = bufferHours * e.rate;
  return { hours, bufferHours, work, buffer, total: work + buffer + e.expenses, unestimated: items.filter((i) => !e.hours[i.id]) };
}

/** Extra work only. Hours and rate are the freelancer's; nothing here is guessed. */
export function changeImpact(review: Pick<ChangeReview, "changes" | "hours">, e: Estimate) {
  const extra: Change[] = review.changes.filter((c) => c.classification === "new" || c.classification === "modified");
  const totals = calculateEstimate(extra, { ...e, hours: review.hours, expenses: 0 });
  const days = e.hoursPerDay > 0 ? Math.ceil((totals.hours + totals.bufferHours) / e.hoursPerDay) : null;
  return { extra, days, ...totals };
}

/** Not settled, so not priced. */
export const excludedFromEstimate = (findings: Finding[]) =>
  findings.filter((f) => f.decision !== "required" && (["deliverable", "feature"].includes(f.category) || f.decision === "excluded"));

export const money = (amount: number, currency: string) => {
  const value = amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency.trim()} ${value}`.trim();
};
