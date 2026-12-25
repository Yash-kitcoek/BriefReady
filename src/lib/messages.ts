import { IMPACT_RANK } from "./review";
import { CATEGORY_LABELS, type Change, type ClientQuestion, type Impact, type Project, type Tone } from "./types";

export const PRIORITY_LABELS: Record<Impact, string> = { high: "Critical", medium: "Important", low: "Optional" };

const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** Fills a fixed template. It only repeats confirmed titles and the user's own questions, so it cannot promise anything new. */
export function clarificationMessage(tone: Tone, questions: ClientQuestion[], confirmed: string[]): string {
  const open = questions.filter((q) => q.question.trim()).sort((a, b) => IMPACT_RANK[a.priority] - IMPACT_RANK[b.priority]);
  const context = list([...new Set(confirmed)].slice(0, 5).map(lowerFirst));
  if (!open.length)
    return `Hi,\n\nThanks for the details. ${context ? `I have noted: ${context}. ` : ""}I have no open questions at the moment and will send the project scope for your review.\n\nThanks!`;

  // Groups follow their most important question, so critical topics stay on top.
  const groups = [...Map.groupBy(open, (q) => q.category)];
  let n = 0;
  const grouped = groups.map(([category, qs]) => `${CATEGORY_LABELS[category]}\n${qs.map((q) => `${++n}. ${q.question.trim()}`).join("\n")}`).join("\n\n");
  const flat = open.map((q, i) => `${i + 1}. ${q.question.trim()}`).join("\n");

  if (tone === "concise")
    return `Hi,\n\nBefore I can prepare the scope, please confirm:\n\n${flat}\n\nThanks!`;
  if (tone === "friendly")
    return `Hi there,\n\nThanks so much for getting in touch!${context ? ` So far I've noted: ${context}.` : ""}\n\nI want to get this right for you, so a few quick questions first:\n\n${grouped}\n\nShort answers are fine. Once I have them, I'll put together a clear scope for you to look over.\n\nThanks!`;
  return `Hello,\n\nThank you for sharing your project requirements.${context ? ` From your message I have noted: ${context}.` : ""}\n\nBefore I prepare the scope and timeline, I would like to clarify the points below so that we both expect the same result.\n\n${grouped}\n\nOnce these are confirmed, I can prepare the project scope for your review.\n\nKind regards`;
}

export const confirmedTitles = (project: Project) =>
  project.review.findings.filter((f) => f.decision === "required" && ["deliverable", "feature"].includes(f.category)).map((f) => f.title);

export function changeMessage(changes: Change[]): string {
  const of = (c: Change["classification"]) => changes.filter((x) => x.classification === c).map((x) => lowerFirst(x.requirement));
  const added = of("new"), modified = of("modified"), removed = of("removed"), unsure = of("uncertain");
  if (!added.length && !modified.length && !removed.length && !unsure.length)
    return "Hi,\n\nThanks for the update. This is already covered by the scope we agreed, so nothing changes.\n\nThanks!";
  return [
    "Hi,\n\nThanks for the update.",
    added.length && `I noticed that ${list(added)} ${added.length > 1 ? "are" : "is"} not part of the scope we agreed.`,
    modified.length && `You also mentioned a change to something we already agreed: ${list(modified)}.`,
    removed.length && `I understand you no longer need ${list(removed)}. Please confirm so I can update the scope.`,
    unsure.length && `Could you tell me a little more about ${list(unsure)}, so I know whether it belongs in this project?`,
    (added.length || modified.length) && "I am happy to discuss this. Before I start on it, let's review the extra effort, timeline and cost together.",
    "Thanks!",
  ].filter(Boolean).join("\n\n");
}
