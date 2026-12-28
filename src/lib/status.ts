import { readiness } from "./readiness";
import type { Template } from "./templates";
import type { Project } from "./types";

/** Requests in the latest client message that nobody has agreed or turned down yet. */
export function waitingChanges(project: Project) {
  const latest = project.changeReviews.at(-1);
  if (!latest || latest.declined || latest.resultVersion !== null) return [];
  return latest.changes.filter((c) => ["new", "modified", "removed"].includes(c.classification));
}

export function projectStatus(project: Project): { label: string; tone: "confirmed" | "unclear" | "open" } {
  if (waitingChanges(project).length) return { label: "Change waiting", tone: "unclear" };
  if (project.baselines.length) return { label: "Scope agreed", tone: "confirmed" };
  return readiness(project).label === "Ready to quote" ? { label: "Ready to quote", tone: "confirmed" } : { label: "In progress", tone: "open" };
}

/** Only picks an icon, so a wrong guess is harmless. */
export function projectKind({ template, name, draft }: Project): Template | null {
  if (template) return template;
  // The name can hold the client's business, such as "clothing shop", so what they asked for comes first.
  const text = draft.checklist.map((i) => i.text).join(" ") || name;
  if (/shop|store|commerce/i.test(text)) return "ecommerce";
  if (/\bapp\b/i.test(text)) return "app";
  if (/logo|design|banner/i.test(text) && !/site/i.test(text)) return "design";
  return /site|page/i.test(text) ? "website" : null;
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
/** "2 days ago", "yesterday", "just now". */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.round((Date.parse(iso) - now) / 60_000);
  if (minutes > -1) return "just now";
  if (minutes > -60) return relative.format(minutes, "minute");
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), "hour");
  const days = Math.round(minutes / 60 / 24);
  if (days > -14) return relative.format(days, "day");
  return days > -60 ? relative.format(Math.round(days / 7), "week") : relative.format(Math.round(days / 30), "month");
}
