import type { ChecklistItem, Estimate, Finding } from "./types";

export const EMPTY_ESTIMATE: Estimate = { hours: {}, rate: 0, bufferPercent: 0, expenses: 0, currency: "USD" };

export function calculateEstimate(items: ChecklistItem[], e: Estimate) {
  const hours = items.reduce((sum, i) => sum + (e.hours[i.id] ?? 0), 0);
  const bufferHours = (hours * e.bufferPercent) / 100;
  const work = hours * e.rate;
  const buffer = bufferHours * e.rate;
  return { hours, bufferHours, work, buffer, total: work + buffer + e.expenses, unestimated: items.filter((i) => !e.hours[i.id]) };
}

/** Not settled, so not priced. */
export const excludedFromEstimate = (findings: Finding[]) =>
  findings.filter((f) => f.decision !== "required" && (["deliverable", "feature"].includes(f.category) || f.decision === "excluded"));

export const money = (amount: number, currency: string) => {
  const value = amount.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency.trim()} ${value}`.trim();
};
