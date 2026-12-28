import { clientQuote, findOffsets } from "./evidence";
import { isRequest, onlyInAiOrder, readDecision, splitClauses, splitSentences } from "./language";
import { suggestCriteria } from "./suggest";
import { TOPICS } from "./topics";
import {
  CATEGORY_LABELS, TBC,
  type BriefSection, type Category, type Decision, type Extraction, type Finding, type ProposedFinding, type Review, type Status,
} from "./types";

export const IMPACT_RANK = { high: 0, medium: 1, low: 2 };
// Scope, deadline, functionality, content and ownership, acceptance, then the rest.
const QUESTION_ORDER: Category[] = [
  "deliverable", "timeline", "feature", "content_asset", "responsibility", "acceptance", "constraint", "goal", "other",
];
const BRIEF_ORDER = Object.keys(CATEGORY_LABELS) as Category[];

export const statusOf = (decision: Decision): Status =>
  decision === "required" || decision === "excluded" ? "confirmed" : decision === "unanswered" ? "missing" : "unclear";

const normalise = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w && !["a", "an", "the", "page", "section", "feature"].includes(w)).join(" ");

/** A real quote can still be misread. Compare the model's decision with the words around the quote. The basic scan already reads them. */
function checkContext(item: ProposedFinding, quote: string, text: string): { decision: Decision; caution: string | null } {
  const keep = { decision: item.decision, caution: null };
  if (item.decision !== "required" && item.decision !== "excluded") return keep;

  if (item.decision === "required" && (item.topic === "deadline" || item.category === "timeline") && !/\d|\b(one|two|three|four|five|six|week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|christmas|easter|diwali)\b/i.test(quote))
    return { decision: "ambiguous", caution: "Marked unclear because the quote has no date or duration." };

  // Read from both ends of the quote, so a "maybe" or "later" inside it counts too.
  const readAt = (c: string, start: number, end: number) =>
    [readDecision(c, start, start), readDecision(c, end, end)].find((d) => d && d !== "required") ?? "required";
  const around = splitSentences(text).flatMap(splitClauses).filter((c) => c.includes(quote)).map((c) => readAt(c, c.indexOf(quote), c.indexOf(quote) + quote.length));
  // A quote that runs across clauses fits in none of them, so read each clause inside it.
  const reads = around.length ? around : splitSentences(quote).flatMap(splitClauses).map((c) => readAt(c, 0, c.length));
  if (item.decision === "excluded")
    return reads.includes("excluded") ? keep : { decision: "ambiguous", caution: "Marked unclear because nothing around the quote rules it out." };
  if (reads.includes("required")) return keep;
  const read = reads[0];
  if (read === "tentative") return { decision: "tentative", caution: "Marked unclear because the wording around the quote is tentative." };
  if (read === "conditional") return { decision: "conditional", caution: "Marked unclear because the client attached a condition." };
  if (read === "excluded") return { decision: "ambiguous", caution: "Marked unclear because the wording around the quote is negative." };
  return keep;
}

/** The model sometimes names a point correctly but misquotes it. If the client asks for exactly that, their own clause is the evidence. */
function findClause(title: string, text: string): string {
  const name = title.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  if (name.length < 3) return "";
  const words = new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "iu");
  return splitSentences(text).filter(isRequest).flatMap(splitClauses).map((c) => c.trim()).find((c) => words.test(c)) ?? "";
}

/** Splits proposals into findings with verified quotes and titles whose quote is not in the request. */
export function verifyEvidence(proposed: Extraction["findings"], requestText: string, mode: Review["mode"]) {
  const findings: Finding[] = [];
  const needsReview: string[] = [];

  for (const proposal of proposed) {
    // The model sometimes files the thing being built as a goal, which would leave it off the checklist.
    const item: ProposedFinding = proposal.topic === "deliverables" ? { ...proposal, category: "deliverable" } : proposal;
    let offsets: number[] = [];
    let quote: string | null = null;
    let conflictQuote: string | null = null;
    let { decision } = item;
    let caution: string | null = null;

    if (decision !== "unanswered") {
      quote = clientQuote(requestText, item.evidenceQuote?.trim() ?? "") || findClause(item.title, requestText);
      offsets = findOffsets(requestText, quote);
      if (!offsets.length || onlyInAiOrder(requestText, quote)) {
        needsReview.push(item.title);
        continue;
      }
      if (decision === "conflicting") {
        conflictQuote = clientQuote(requestText, item.conflictQuote?.trim() ?? "");
        if (!conflictQuote || conflictQuote === quote) {
          conflictQuote = null;
          decision = "ambiguous";
          caution = "Marked unclear because a second, contradicting quote could not be verified.";
        }
      } else if (mode === "ai") ({ decision, caution } = checkContext(item, quote, requestText));
    }

    const status = statusOf(decision);
    // Confirmed points are separate facts; open points on a single-answer topic are one decision.
    const decisionKey = TOPICS[item.topic].single && status !== "confirmed" ? item.topic : `${item.topic}:${normalise(item.title)}`;
    if (findings.some((f) => f.decisionKey === decisionKey && f.decision === decision && (f.evidenceQuote === quote || status === "confirmed"))) continue;
    findings.push({
      ...item, decision, status, decisionKey, caution, evidenceQuote: quote, conflictQuote, offsets,
      question: status === "confirmed" ? null : item.question?.trim() || `Could you clarify: ${item.title}?`,
      whyItMatters: status === "confirmed" ? null : item.whyItMatters?.trim() || TOPICS[item.topic].why,
      ifUnresolved: status === "confirmed" ? null : item.ifUnresolved?.trim() || TOPICS[item.topic].risk,
      id: "",
    });
  }

  const resolved = mergeConflicts(findings);
  // "ASAP" already raises the delivery date, so a second "no delivery date" finding adds nothing.
  const kept = resolved.filter((f) => f.status !== "missing" || !resolved.some((o) => o.status === "unclear" && o.decisionKey === f.decisionKey));
  return { findings: kept.map((f, i) => ({ ...f, id: `f${i + 1}` })), needsReview };
}

/** The same thing both required and excluded is a contradiction, not two facts. */
function mergeConflicts(findings: Finding[]): Finding[] {
  const dropped = new Set<Finding>();
  // "Live this Friday" cannot be confirmed while the same words are part of a contradiction.
  // Only for topics with one answer: a sentence can ask for two features and contradict just one of them.
  for (const c of findings) if (c.decision === "conflicting" && TOPICS[c.topic].single)
    for (const f of findings) if (f.status === "confirmed" && f.topic === c.topic && [c.evidenceQuote!, c.conflictQuote!].some((q) => q.includes(f.evidenceQuote!) || f.evidenceQuote!.includes(q))) dropped.add(f);
  const merged = findings.map((f): Finding => {
    if (f.decision !== "required") return f;
    const denial = findings.find((o) => o.decision === "excluded" && o.decisionKey === f.decisionKey);
    if (!denial) return f;
    dropped.add(denial);
    return {
      ...f, decision: "conflicting", status: "unclear", impact: "high", conflictQuote: denial.evidenceQuote,
      detail: "The request asks for this in one place and rules it out in another.",
      whyItMatters: TOPICS[f.topic].why, ifUnresolved: TOPICS[f.topic].risk,
      question: `Your message both asks for and rules out "${f.title}". Which one is right?`,
    };
  });
  return merged.filter((f) => !dropped.has(f));
}

export const byPriority = (a: Finding, b: Finding) =>
  IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact] || QUESTION_ORDER.indexOf(a.category) - QUESTION_ORDER.indexOf(b.category);

/** Open findings, most consequential first, one group per underlying decision. */
export function openDecisions(findings: Finding[]): Finding[][] {
  const groups = Map.groupBy(findings.filter((f) => f.status !== "confirmed").sort(byPriority), (f) => f.decisionKey);
  return [...groups.values()];
}

function buildBrief(findings: Finding[]): BriefSection[] {
  const required = findings.filter((f) => f.decision === "required");
  const scope = required.filter((f) => ["goal", "deliverable", "feature"].includes(f.category));
  const summary: BriefSection = {
    key: "summary",
    label: "Project summary",
    fields: [
      scope.length
        ? {
            value: `The request asks for: ${[...new Set(scope.map((f) => f.title))].join("; ")}.`,
            state: "confirmed",
            sourceFindingIds: scope.map((f) => f.id),
          }
        : { value: "Project scope to be confirmed.", state: "to_confirm", sourceFindingIds: [] },
    ],
  };
  // The client's own words go in the brief, so a loose title cannot change what was agreed.
  const line = (f: Finding) => ({ value: `${f.title}: "${f.evidenceQuote}"`, state: "confirmed" as const, sourceFindingIds: [f.id] });

  const sections = BRIEF_ORDER.map((category): BriefSection => {
    const mine = required.filter((f) => f.category === category);
    return {
      key: category,
      label: CATEGORY_LABELS[category],
      fields: mine.length
        ? mine.map(line)
        : [{
            value: TBC,
            state: "to_confirm",
            sourceFindingIds: findings.filter((f) => f.category === category && f.status !== "confirmed").map((f) => f.id),
          }],
    };
  }).filter((s) => s.key !== "other" || s.fields[0].state === "confirmed");

  return [summary, ...sections];
}

export function buildReview(extraction: Extraction, requestText: string, mode: Review["mode"]): Review {
  const { findings, needsReview } = verifyEvidence(extraction.findings, requestText, mode);

  const questions = openDecisions(findings).map((group, i) => ({
    id: `q${i + 1}`,
    priority: group[0].impact,
    category: group[0].category,
    question: group[0].question!,
    reason: group[0].whyItMatters!,
    relatedFindingIds: group.map((f) => f.id),
  }));

  const checklist = findings
    .filter((f) => f.decision === "required" && (f.category === "deliverable" || f.category === "feature"))
    .map((f, i) => ({ id: `c${i + 1}`, text: f.title, sourceFindingIds: [f.id], checked: false, criteria: suggestCriteria(f.title, findings) }));

  return { mode, findings, needsReview, brief: buildBrief(findings), checklist, questions };
}
