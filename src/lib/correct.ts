import { messageAt } from "./conversation";
import { clientQuote, findOffsets } from "./evidence";
import { derive, isSameThing, keyOf, statusOf } from "./review";
import { suggestBoundaries } from "./suggest";
import { TOPICS, type Topic } from "./topics";
import { CATEGORY_OF, type Boundary, type BriefSection, type Decision, type Finding, type Project } from "./types";

export type Correction = { title: string; decision: Decision; topic: Topic; quote: string; question: string };
/** `lost` lists the user's own edits that no longer have a place, so they can be asked first. */
export type Corrected = { project: Project; lost: string[] };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const boundaryKey = (b: Boundary) => `${b.kind}|${b.text}`;

/** Changes one finding, or adds one when `id` is null. Returns a message for the user if the words are not the client's. */
export function correctFinding(project: Project, id: string | null, c: Correction): Corrected | string {
  const { originalRequest: text, messages, review } = project;
  const old = review.findings.find((f) => f.id === id);
  const title = c.title.trim();
  if (!title) return "Give this point a short name.";

  const typed = c.decision === "unanswered" ? "" : c.quote.trim();
  const quote = typed && clientQuote(text, typed);
  const offsets = quote ? findOffsets(text, quote).filter((at) => !messages.length || messages[messageAt(messages, at)]?.byClient) : [];
  if (typed && !offsets.length) return "These words are not in the client's message. Copy them exactly, or leave this empty.";

  const status = statusOf(c.decision);
  const open = status !== "confirmed";
  const topicChanged = c.topic !== old?.topic;
  const next: Finding = {
    id: old?.id ?? `u${crypto.randomUUID()}`,
    title, decision: c.decision, status, topic: c.topic, offsets,
    category: old && !topicChanged ? old.category : CATEGORY_OF[c.topic],
    decisionKey: keyOf(c.topic, title, status),
    evidenceQuote: quote || null,
    conflictQuote: c.decision === "conflicting" ? old?.conflictQuote ?? null : null,
    detail: old ? "You corrected this." : "You added this.",
    impact: old?.impact ?? "medium",
    caution: null,
    question: open ? c.question.trim() || `Could you clarify: ${title}?` : null,
    whyItMatters: open ? (!topicChanged && old?.whyItMatters) || TOPICS[c.topic].why : null,
    ifUnresolved: open ? (!topicChanged && old?.ifUnresolved) || TOPICS[c.topic].risk : null,
    ...(old?.replaces && quote && { replaces: old.replaces }),
    ...(old && !old.added ? { was: old.was ?? original(old) } : { added: true }),
  };
  const others = review.findings.filter((f) => f.id !== next.id)
    // "Delivery date is missing" is answered once a date is confirmed. "Which payment provider?" is only answered if payments are ruled out.
    .filter((f) => open || f.status !== "missing" || !(isSameThing(f.title, title) || (f.topic === c.topic && TOPICS[c.topic].single && (c.decision === "excluded" || !["payments", "authentication"].includes(c.topic)))));
  const at = old ? review.findings.indexOf(old) : -1;
  const findings = at < 0 ? [...others, next] : review.findings.flatMap((f) => (f === old ? [next] : others.includes(f) ? [f] : []));
  return withFindings(project, findings);
}

const original = ({ was: _was, ...finding }: Finding) => finding;

/** Takes a finding out. One the user added is simply gone; one from the analysis can be brought back. */
export function rejectFinding(project: Project, id: string): Corrected {
  const f = project.review.findings.find((x) => x.id === id)!;
  const rejected = [...(project.review.rejected ?? []), ...(f.added ? [] : [f])];
  return withFindings({ ...project, review: { ...project.review, rejected } }, project.review.findings.filter((x) => x !== f));
}

/** Back to what the analysis said. */
export function undoCorrection(project: Project, id: string): Corrected {
  const { findings, rejected = [] } = project.review;
  const back = rejected.find((f) => f.id === id);
  if (back) return withFindings({ ...project, review: { ...project.review, rejected: rejected.filter((f) => f !== back) } }, [...findings, back]);
  return withFindings(project, findings.map((f) => (f.id === id && f.was ? f.was : f)));
}

export const isCorrected = ({ review }: Pick<Project, "review">) => !!review.rejected?.length || review.findings.some((f) => f.was || f.added);

/** Rebuilds the brief, checklist, questions and suggestions from the findings, then puts the user's own edits back on top. */
function withFindings(project: Project, findings: Finding[]): Corrected {
  const { review: base, draft } = project;
  const review = { ...base, findings, ...derive(findings) };
  const lost: string[] = [];

  const editedLines = draft.brief.flatMap((s) => s.fields.filter((f) => f.edited).map((field) => ({ key: s.key, field })));
  const placed = new Set<object>();
  const take = (match: (e: (typeof editedLines)[number]) => boolean) => {
    const found = editedLines.find((e) => !placed.has(e) && match(e));
    if (found) placed.add(found);
    return found?.field;
  };
  const brief = review.brief.map((section): BriefSection => {
    const fields = section.fields.map((f) => {
      const mine = take((e) => section.key === "summary" ? e.key === "summary"
        : f.state === "confirmed" ? e.key !== "summary" && e.field.state === "confirmed" && e.field.sourceFindingIds[0] === f.sourceFindingIds[0]
        : e.key === section.key && e.field.state === "to_confirm");
      return mine ? { ...f, value: mine.value, edited: true } : f;
    });
    // An answer the user typed over "To be confirmed" stays, beside whatever is confirmed now.
    for (let own; (own = take((e) => e.key === section.key && e.field.state === "to_confirm"));) fields.push({ ...own, sourceFindingIds: [] });
    return { ...section, fields };
  });
  lost.push(...editedLines.filter((e) => !placed.has(e)).map((e) => e.field.value));

  const itemOf = <T extends { sourceFindingIds: string[] }>(list: T[], item: T) => list.find((i) => i.sourceFindingIds[0] === item.sourceFindingIds[0]);
  const checklist = review.checklist.flatMap((item) => {
    const mine = itemOf(draft.checklist, item);
    const before = itemOf(base.checklist, item);
    if (!mine) return [item];
    return [{
      ...item, id: mine.id, checked: mine.checked,
      text: before && mine.text === before.text ? item.text : mine.text,
      criteria: before && same(mine.criteria, before.criteria) ? item.criteria : mine.criteria,
    }];
  });
  for (const mine of draft.checklist) {
    const before = itemOf(base.checklist, mine);
    const touched = mine.checked || project.estimate.hours[mine.id] || mine.text !== before?.text || !same(mine.criteria, before.criteria);
    if (!itemOf(review.checklist, mine) && touched) lost.push(mine.text);
  }

  type Question = (typeof draft.questions)[number];
  const about = (list: Question[], q: Question) => list.find((x) => x.relatedFindingIds.some((id) => q.relatedFindingIds.includes(id)));
  const questions = review.questions.flatMap((q) => {
    const mine = about(draft.questions, q);
    const before = about(base.questions, q);
    if (!mine) return before ? [] : [q]; // The user removed this question.
    return [{ ...q, id: mine.id, question: before && mine.question === before.question ? q.question : mine.question }];
  });
  for (const mine of draft.questions) if (!about(review.questions, mine) && mine.question !== about(base.questions, mine)?.question) lost.push(mine.question);

  const suggestedBefore = new Map(suggestBoundaries(base.findings).map((b) => [boundaryKey(b), b]));
  const suggestedNow = suggestBoundaries(findings);
  const nowKeys = new Set(suggestedNow.map(boundaryKey));
  const kept = draft.boundaries.filter((b) => {
    const before = suggestedBefore.get(boundaryKey(b));
    return !before || nowKeys.has(boundaryKey(b)) || b.confirmed !== before.confirmed;
  });
  const have = new Set([...suggestedBefore.keys(), ...kept.map(boundaryKey)]);
  const boundaries = [...kept, ...suggestedNow.filter((b) => !have.has(boundaryKey(b))).map((b) => ({ ...b, id: crypto.randomUUID() }))];

  return { project: { ...project, review, draft: { ...draft, brief, checklist, questions, boundaries } }, lost: [...new Set(lost.map((l) => l.trim()).filter(Boolean))] };
}
