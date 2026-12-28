import { openDecisions } from "./review";
import type { Project } from "./types";

type Step = { text: string; tab: "brief" | "client" | "estimate"; button: string };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Whether the freelancer can give a price yet. The clarity score rates the client's message; this follows the work done since. */
export function readiness({ review, draft, estimate }: Pick<Project, "review" | "draft" | "estimate">) {
  const decisions = openDecisions(review.findings);
  const isSettled = (key: string) => draft.settled.includes(key);
  const pending = decisions.filter(([f]) => !isSettled(f.decisionKey));
  const blockers = pending.filter(([f]) => f.impact === "high");
  const confirmed = review.findings.filter((f) => f.status === "confirmed").length;
  const unconfirmed = draft.boundaries.filter((b) => !b.confirmed && b.text.trim()).length;
  const answered = new Set(review.findings.filter((f) => f.status !== "confirmed" && isSettled(f.decisionKey)).map((f) => f.id));
  const unwritten = draft.brief.filter((s) => s.fields.some((f) => f.state === "to_confirm" && !f.edited && f.sourceFindingIds.some((id) => answered.has(id))));
  const unpriced = draft.checklist.filter((i) => i.text.trim() && !estimate.hours[i.id]).length;

  const next: Step =
    blockers.length ? { text: `Ask the client about: ${blockers.map(([f]) => f.title).join(", ")}.`, tab: "client", button: "Write to the client" }
    : pending.length ? { text: `Settle the last ${plural(pending.length, "open point")}: ${pending.map(([f]) => f.title).join(", ")}.`, tab: "client", button: "Write to the client" }
    : unwritten.length ? { text: `Write the client's answers into the brief: ${unwritten.map((s) => s.label).join(", ")}.`, tab: "brief", button: "Open the brief" }
    : unconfirmed ? { text: `Confirm or remove ${plural(unconfirmed, "suggested assumption, exclusion or dependency", "suggested assumptions, exclusions and dependencies")}.`, tab: "brief", button: "Open the brief" }
    : unpriced ? { text: `Add your hours for ${plural(unpriced, "item")}.`, tab: "estimate", button: "Open the estimate" }
    : { text: "Share the brief so the client can approve it, then send your price.", tab: "client", button: "Share the brief" };

  return {
    label: blockers.length ? "Not ready to quote" : pending.length || unwritten.length || unconfirmed ? "Nearly ready to quote" : "Ready to quote",
    settled: confirmed + decisions.length - pending.length,
    total: confirmed + decisions.length,
    pending: pending.length,
    blockers: blockers.length,
    unconfirmed,
    next,
  };
}
