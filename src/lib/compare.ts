import { DATE_PATTERN, scanTerms, unknownRequests } from "./basic-scan";
import { clientQuote, findOffsets } from "./evidence";
import { onlyInAiOrder, splitSentences } from "./language";
import { TOPICS } from "./topics";
import type { Baseline, Change, Classification, CompareResponse, Comparison, Finding, Project, ScopeItem } from "./types";

export const CLASSIFICATION_LABELS: Record<Classification, string> = {
  new: "New",
  modified: "Modified",
  removed: "Removed",
  uncertain: "Needs your review",
  existing: "Already in scope",
};

/** Added after a scope item's title in lists. */
export const KIND_NOTE: Record<ScopeItem["kind"], string> = { included: "", excluded: " (not included)", undecided: " (undecided)" };

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter((w) => !["a", "an", "the", "and", "page", "section", "online"].includes(w)) ?? [];

/** Findings become scope items. Hedged and conditional ones are kept as undecided, so they are not "new" later. */
export function scopeFromFindings(findings: Finding[]): ScopeItem[] {
  return findings
    .filter((f) => f.status === "confirmed" || ["tentative", "conditional", "conflicting"].includes(f.decision))
    .map((f) => ({
      id: f.id,
      title: f.evidenceQuote && (f.topic === "deadline" || f.topic === "budget") ? `${f.title}: ${f.evidenceQuote}` : f.title,
      topic: f.topic,
      kind: f.decision === "required" ? "included" : f.decision === "excluded" ? "excluded" : "undecided",
    }));
}

/** The first version: the findings, with the exclusions the freelancer confirmed. */
export function firstScope({ review, draft }: Pick<Project, "review" | "draft">): ScopeItem[] {
  const agreed = draft.boundaries.filter((b) => b.kind === "exclusion" && b.confirmed && b.text.trim());
  const items = scopeFromFindings(review.findings);
  return [
    ...items.map((i): ScopeItem => (agreed.some((b) => b.findingId === i.id) ? { ...i, kind: "excluded" } : i)),
    ...agreed.filter((b) => !items.some((i) => i.id === b.findingId)).map((b): ScopeItem => ({ id: b.id, title: b.text.trim().slice(0, 500), topic: "other", kind: "excluded" })),
  ];
}

function describeOriginal(item: ScopeItem | undefined) {
  if (!item) return "Not in the original scope";
  return { included: `Agreed: ${item.title}`, excluded: `Agreed as not included: ${item.title}`, undecided: `Raised earlier but never agreed: ${item.title}` }[item.kind];
}

/** Checks quotes and scope links, and corrects classifications the scope itself disproves. */
export function verifyChanges(proposed: Comparison, scope: ScopeItem[], message: string, mode: CompareResponse["mode"]): CompareResponse {
  const changes: Change[] = [];
  const needsReview: string[] = [];
  for (const change of proposed.changes) {
    const quote = clientQuote(message, change.evidenceQuote.trim()) ?? "";
    const offsets = findOffsets(message, quote);
    if (!offsets.length || onlyInAiOrder(message, quote)) {
      needsReview.push(change.requirement);
      continue;
    }
    let { classification, why } = change;
    // The model sometimes forgets to link a new request to an earlier maybe or exclusion about the same single decision.
    const item = scope.find((s) => s.id === change.scopeItemId)
      ?? (classification === "new" && TOPICS[change.topic].single ? scope.find((s) => s.topic === change.topic && s.kind !== "included") : undefined);
    if (!item && classification !== "new" && classification !== "uncertain") {
      classification = "uncertain";
      why = `${why} No matching item was found in the scope, so please check this one.`;
    } else if (item && item.kind !== "included" && (classification === "existing" || classification === "modified") && !(item.kind === "excluded" && classification === "existing")) {
      classification = "new";
      why = item.kind === "excluded" ? "The scope says this is not included." : "It was raised earlier but never agreed.";
    } else if (item?.kind === "included" && classification === "new") {
      classification = "uncertain";
      why = `${why} The scope already has a related item, so this may be a repeat or an extension.`;
    }
    const key = `${classification}|${item?.id ?? words(change.requirement).join(" ")}`;
    if (changes.some((c) => `${c.classification}|${c.scopeItemId ?? words(c.requirement).join(" ")}` === key)) continue;
    changes.push({ ...change, classification, why, evidenceQuote: quote, offsets, scopeItemId: item?.id ?? null, originalState: describeOriginal(item), id: `n${changes.length + 1}`, accepted: false });
  }
  const order: Classification[] = ["new", "modified", "removed", "uncertain", "existing"];
  changes.sort((a, b) => order.indexOf(a.classification) - order.indexOf(b.classification));
  return { mode, changes, needsReview };
}

const CHANGES_EXISTING = /\b(change|make|instead|rather than|replace|update|bigger|larger|more|extra|another|redesign|rename|move|switch)\b/i;

/** Keyword comparison used when no AI provider is available. */
export function basicCompare(message: string, scope: ScopeItem[]): Comparison {
  // Read each scope title with the same terms as the message, so "Card payments" matches "payment gateway".
  const known = scope.map((item) => ({ item, titles: scanTerms(`Please add ${item.title}`).map((t) => t.title), words: words(item.title) }));
  const lookup = (title: string) =>
    known.find((k) => k.titles.includes(title) || k.item.title.toLowerCase() === title.toLowerCase())?.item ??
    known.find((k) => k.words.length > 0 && words(title).length > 0 && words(title).every((w) => k.words.includes(w)))?.item;

  const changes: Comparison["changes"] = scanTerms(message).map((f) => {
    const item = lookup(f.title);
    const base = { requirement: f.title, topic: f.topic, scopeItemId: item?.id ?? null, evidenceQuote: f.evidenceQuote!, impact: f.impact, potentialImpact: TOPICS[f.topic].risk };
    if (f.decision === "tentative" || f.decision === "conditional")
      return { ...base, classification: "uncertain", why: f.detail, action: "Ask whether the client wants this now." };
    if (f.decision === "excluded")
      return item?.kind === "included"
        ? { ...base, classification: "removed", why: "The client no longer wants something that was agreed.", potentialImpact: "Work already done on it may be wasted, and the price may need to change.", action: "Confirm the removal and what happens to work already done." }
        : { ...base, classification: item ? "existing" : "uncertain", why: item ? "It was already outside the agreed work." : "The client rules out something the scope never mentioned.", impact: "low", action: "No change needed unless you had assumed it." };
    if (item?.kind === "included")
      return CHANGES_EXISTING.test(f.evidenceQuote!)
        ? { ...base, classification: "modified", why: "It is in the scope, but the message asks for it to be different.", action: "Agree exactly what changes before you start." }
        : { ...base, classification: "existing", why: "The scope already covers it.", impact: "low", potentialImpact: "None expected.", action: "No change needed." };
    return { ...base, classification: "new", why: item ? (item.kind === "excluded" ? "The scope says this is not included." : "It was raised earlier but never agreed.") : "Nothing in the scope covers it.", action: "Agree effort, timeline and cost before you start." };
  });

  const deadline = scope.find((s) => s.topic === "deadline" && s.kind === "included");
  for (const sentence of splitSentences(message)) {
    const date = sentence.match(DATE_PATTERN)?.[0];
    if (!date) continue;
    const same = deadline?.title.toLowerCase().includes(date.toLowerCase());
    changes.push({
      requirement: `Date: ${date}`, topic: "deadline", scopeItemId: deadline?.id ?? null, evidenceQuote: sentence,
      classification: same ? "existing" : deadline ? "modified" : "new", impact: same ? "low" : "high",
      why: same ? "It matches the agreed date." : deadline ? "It differs from the agreed date." : "The scope has no agreed date.",
      potentialImpact: same ? "None expected." : TOPICS.deadline.risk, action: same ? "No change needed." : "Check the date against the remaining work before you accept it.",
    });
  }
  for (const { title, quote } of unknownRequests(message, changes.map((c) => c.evidenceQuote)))
    changes.push({
      requirement: title, topic: "other", scopeItemId: null, evidenceQuote: quote, classification: "uncertain", impact: "medium",
      why: "The basic comparison found a request here but does not know this feature.", potentialImpact: TOPICS.other.risk, action: "Read the sentence and choose the right label.",
    });
  return { changes };
}

/** The next version. Earlier versions are never touched. */
export function nextBaseline(current: Baseline, changes: Change[], note: string, now: string): Baseline {
  const version = current.version + 1;
  let items = current.items;
  for (const c of changes.filter((x) => x.accepted)) {
    if (c.classification === "removed") items = items.map((i) => (i.id === c.scopeItemId ? { ...i, kind: "excluded" } : i));
    else if (c.classification === "modified") items = items.map((i) => (i.id === c.scopeItemId ? { ...i, title: `${i.title} (changed: ${c.requirement})` } : i));
    else if (c.classification === "new" && c.scopeItemId) items = items.map((i) => (i.id === c.scopeItemId ? { ...i, title: c.requirement, kind: "included" } : i));
    else if (c.classification === "new") items = [...items, { id: `v${version}-${c.id}`, title: c.requirement, topic: c.topic, kind: "included" }];
  }
  return { version, createdAt: now, note, items };
}
