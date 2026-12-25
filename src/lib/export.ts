import { CLASSIFICATION_LABELS } from "./compare";
import { calculateEstimate, excludedFromEstimate, money } from "./estimate";
import { scoreScope } from "./score";
import type { BriefSection, ChecklistItem, ClientQuestion, Project } from "./types";

export const sectionText = (s: BriefSection) =>
  `## ${s.label}\n${s.fields.filter((f) => f.value.trim()).map((f) => `- ${f.value.trim()}`).join("\n")}`;

export const briefText = (brief: BriefSection[]) => `# Draft brief\n\n${brief.map(sectionText).join("\n\n")}`;

export const checklistText = (items: ChecklistItem[]) =>
  `# Deliverables checklist\n\n${items.filter((i) => i.text.trim()).map((i) => `- [${i.checked ? "x" : " "}] ${i.text.trim()}`).join("\n") || "No confirmed deliverables yet."}`;

export const questionsText = (questions: ClientQuestion[]) =>
  questions.filter((q) => q.question.trim()).map((q, i) => `${i + 1}. ${q.question.trim()}`).join("\n") || "No open questions.";

export function estimateText({ draft, estimate, review }: Project) {
  const items = draft.checklist.filter((i) => i.text.trim());
  const t = calculateEstimate(items, estimate);
  const amount = (n: number) => money(n, estimate.currency);
  const excluded = excludedFromEstimate(review.findings);
  return [
    "# Estimate summary",
    "This is the freelancer's own estimate, not a fixed quote.",
    items.map((i) => `- ${i.text.trim()}: ${estimate.hours[i.id] ? `${estimate.hours[i.id]} h, ${amount(estimate.hours[i.id] * estimate.rate)}` : "not estimated"}`).join("\n"),
    [`- Work: ${t.hours} h at ${amount(estimate.rate)} per hour = ${amount(t.work)}`, `- Buffer (${estimate.bufferPercent}%): ${amount(t.buffer)}`, `- Expenses: ${amount(estimate.expenses)}`, `- Total: ${amount(t.total)}`].join("\n"),
    excluded.length && `Not included in this estimate:\n${excluded.map((f) => `- ${f.title}`).join("\n")}`,
  ].filter(Boolean).join("\n\n");
}

export function fullText(project: Project) {
  const { draft, review, baselines, changeReviews, estimate } = project;
  const { score, label } = scoreScope(review.findings);
  const approved = project.responses.some((r) => r.decision === "approved");
  return [
    `# ${project.name}`,
    `${project.isExample ? "Example project. " : ""}${review.mode === "basic" ? "Made with the basic keyword scan, not AI. " : ""}${approved ? "The client approved a shared version; see the project for which one." : "Draft. Not approved by the client."}`,
    `Scope clarity: ${score}/100, ${label.toLowerCase()}.`,
    briefText(draft.brief),
    checklistText(draft.checklist),
    `# Questions for the client\n\n${questionsText(draft.questions)}`,
    Object.values(estimate.hours).some(Boolean) && estimateText(project),
    baselines.length && `# Agreed scope versions\n\n${baselines.map((b) => `## Version ${b.version}, ${b.createdAt.slice(0, 10)}\n${b.note ? `${b.note}\n` : ""}${b.items.map((i) => `- ${i.title}${i.kind === "included" ? "" : i.kind === "excluded" ? " (not included)" : " (undecided)"}`).join("\n")}`).join("\n\n")}`,
    changeReviews.length && `# Change requests\n\n${changeReviews.map((r) => `## ${r.createdAt.slice(0, 10)}, against version ${r.baselineVersion}\n${r.changes.map((c) => `- ${CLASSIFICATION_LABELS[c.classification]}: ${c.requirement} ("${c.evidenceQuote}")`).join("\n") || "- No changes found"}`).join("\n\n")}`,
  ].filter(Boolean).join("\n\n") + "\n";
}
