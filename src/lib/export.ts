import { CLASSIFICATION_LABELS, KIND_NOTE } from "./compare";
import { calculateEstimate, changeImpact, excludedFromEstimate, money } from "./estimate";
import { shortPrint } from "./fingerprint";
import { historyText } from "./history";
import { scoreScope } from "./score";
import { agreedDate } from "./status";
import { BOUNDARY_LABELS, type Baseline, type Boundary, type BriefSection, type ChangeReview, type ChecklistItem, type ClientQuestion, type Project } from "./types";

export const sectionText = (s: BriefSection) =>
  `## ${s.label}\n${s.fields.filter((f) => f.value.trim()).map((f) => `- ${f.value.trim()}`).join("\n")}`;

export const briefText = (brief: BriefSection[]) => `# Draft brief\n\n${brief.map(sectionText).join("\n\n")}`;

const checks = (i: ChecklistItem) => i.criteria.map((c) => c.trim()).filter(Boolean);
/** One entry per item, for the client's page. */
export const criteriaLines = (items: ChecklistItem[]) =>
  items.filter((i) => i.text.trim() && checks(i).length).map((i) => [i.text.trim(), ...checks(i).map((c) => `• ${c}`)].join("\n"));

/** Assumptions, exclusions and dependencies. Anything not confirmed says so. */
export const proposedBoundaries = (boundaries: Boundary[]) =>
  (Object.keys(BOUNDARY_LABELS) as Boundary["kind"][]).map((kind) => ({
    label: BOUNDARY_LABELS[kind],
    lines: boundaries.filter((b) => b.kind === kind && b.text.trim()).map((b) => `${b.text.trim()}${b.confirmed ? "" : " (not confirmed yet)"}`),
  })).filter((s) => s.lines.length);
export const boundariesText = (boundaries: Boundary[]) =>
  `# Assumptions, exclusions and dependencies\n\n${proposedBoundaries(boundaries).map((s) => `## ${s.label}\n${s.lines.map((l) => `- ${l}`).join("\n")}`).join("\n\n") || "None."}`;

export const checklistText = (items: ChecklistItem[]) =>
  `# Deliverables checklist\n\n${items.filter((i) => i.text.trim()).map((i) => [`- [${i.checked ? "x" : " "}] ${i.text.trim()}`, ...checks(i).map((c) => `  - Done when: ${c}`)].join("\n")).join("\n") || "No confirmed deliverables yet."}`;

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

const itemLines = (b: Baseline) => b.items.map((i) => `- ${i.title}${KIND_NOTE[i.kind]}`).join("\n");
/** For the client to keep. If anyone doubts later what was agreed, the fingerprint shows which version it was. */
export const scopeText = (name: string, b: Baseline) =>
  [`Agreed scope for ${name}, version ${b.version}, ${b.createdAt.slice(0, 10)}`, itemLines(b), b.fingerprint && `Fingerprint: ${shortPrint(b.fingerprint)}\nPlease keep this message. The fingerprint shows if this version is changed later.`].filter(Boolean).join("\n\n");

/** What the client is asked to approve. The agreed scope stays as it is until they do. */
export function proposalText(project: Project, review: ChangeReview) {
  const { name, estimate, baselines } = project;
  const agreed = baselines.find((b) => b.version === review.baselineVersion);
  const date = agreedDate(project);
  const { extra, days, ...t } = changeImpact(review, estimate);
  const amount = (n: number) => money(n, estimate.currency);
  return [
    `Scope change proposal: ${name}`,
    `Compared with the scope we agreed (version ${review.baselineVersion}), you asked for:\n${extra.map((c) => `- ${c.requirement} (${CLASSIFICATION_LABELS[c.classification].toLowerCase()}): ${review.hours[c.id] ? `${review.hours[c.id]} h, ${amount(review.hours[c.id] * estimate.rate)}` : "not estimated yet"}`).join("\n")}`,
    [
      `Extra work: ${t.hours} h, ${amount(t.work)}`,
      t.buffer > 0 && `Buffer (${estimate.bufferPercent}%): ${amount(t.buffer)}`,
      `Extra cost: ${amount(t.total)}`,
      days !== null && `Extra time: about ${days} working day${days === 1 ? "" : "s"}`,
    ].filter(Boolean).join("\n"),
    date && `The agreed date is ${date}. This extra work may move it, so let's confirm the date together.`,
    "This is an estimate, not a fixed price or a guaranteed date.",
    `Version ${review.baselineVersion} of the scope${agreed?.fingerprint ? ` (fingerprint ${shortPrint(agreed.fingerprint)})` : ""} stays as it is until you approve this change. Please reply to confirm, or tell me what to change.`,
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
    boundariesText(draft.boundaries),
    checklistText(draft.checklist),
    `# Questions for the client\n\n${questionsText(draft.questions)}`,
    Object.values(estimate.hours).some(Boolean) && estimateText(project),
    baselines.length && `# Agreed scope versions\n\n${baselines.map((b) => `## Version ${b.version}, ${b.createdAt.slice(0, 10)}\n${b.note ? `${b.note}\n` : ""}${itemLines(b)}`).join("\n\n")}`,
    changeReviews.length && `# Change requests\n\n${changeReviews.map((r) => `## ${r.createdAt.slice(0, 10)}, against version ${r.baselineVersion}\n${r.changes.map((c) => `- ${CLASSIFICATION_LABELS[c.classification]}: ${c.requirement} ("${c.evidenceQuote}")`).join("\n") || "- No changes found"}${changeImpact(r, estimate).hours ? `\n\n${proposalText(project, r)}` : ""}`).join("\n\n")}`,
    historyText(project),
  ].filter(Boolean).join("\n\n") + "\n";
}
