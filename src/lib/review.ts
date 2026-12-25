import {
  CATEGORY_LABELS, TBC,
  type BriefSection, type Category, type Extraction, type Finding, type Review,
} from "./types";

const IMPACT_RANK = { high: 0, medium: 1, low: 2 };
// Guide section 10: scope, deadline, functionality, content and ownership, acceptance, then the rest.
const QUESTION_ORDER: Category[] = [
  "deliverable", "timeline", "feature", "content_asset", "responsibility", "acceptance", "constraint", "goal", "other",
];
const BRIEF_ORDER = Object.keys(CATEGORY_LABELS) as Category[];

/** Splits proposals into findings with verified quotes and titles whose quote is not in the request. */
export function verifyEvidence(proposed: Extraction["findings"], requestText: string) {
  const findings: Finding[] = [];
  const needsReview: string[] = [];
  const seen = new Set<string>();

  for (const item of proposed) {
    const quote = item.status === "missing" ? null : (item.evidenceQuote?.trim() ?? "");
    if (quote !== null && (!quote || !requestText.includes(quote))) {
      needsReview.push(item.title);
      continue;
    }
    const key = [item.status, item.category, item.title.trim().toLowerCase(), quote].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push({ ...item, evidenceQuote: quote, id: `f${findings.length + 1}` });
  }
  return { findings, needsReview };
}

function buildBrief(findings: Finding[]): BriefSection[] {
  const confirmed = findings.filter((f) => f.status === "confirmed");
  const scope = confirmed.filter((f) => ["goal", "deliverable", "feature"].includes(f.category));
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

  const sections = BRIEF_ORDER.map((category): BriefSection => {
    const mine = confirmed.filter((f) => f.category === category);
    return {
      key: category,
      label: CATEGORY_LABELS[category],
      fields: mine.length
        ? mine.map((f) => ({
            // The client's own words go in the brief, so a loose title cannot change what was agreed.
            value: `${f.title}: "${f.evidenceQuote}"`,
            state: "confirmed",
            sourceFindingIds: [f.id],
          }))
        : [{
            value: TBC,
            state: "to_confirm",
            sourceFindingIds: findings.filter((f) => f.category === category).map((f) => f.id),
          }],
    };
  }).filter((s) => s.key !== "other" || s.fields[0].state === "confirmed");

  return [summary, ...sections];
}

export function buildReview(extraction: Extraction, requestText: string, mode: Review["mode"]): Review {
  const { findings, needsReview } = verifyEvidence(extraction.findings, requestText);

  const questions = findings
    .filter((f) => f.status !== "confirmed")
    .sort(
      (a, b) =>
        IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact] ||
        QUESTION_ORDER.indexOf(a.category) - QUESTION_ORDER.indexOf(b.category),
    )
    .map((f, i) => ({
      id: `q${i + 1}`,
      priority: f.impact,
      question: f.question?.trim() || `Could you clarify: ${f.title}?`,
      reason: f.detail,
      relatedFindingIds: [f.id],
    }));

  const checklist = findings
    .filter((f) => f.status === "confirmed" && (f.category === "deliverable" || f.category === "feature"))
    .map((f, i) => ({ id: `c${i + 1}`, text: f.title, sourceFindingIds: [f.id], checked: false }));

  return { mode, findings, needsReview, brief: buildBrief(findings), checklist, questions };
}

export type Segment = { text: string; findingIds: string[]; status: "confirmed" | "unclear" | null };

/** Cuts the request at every quote boundary so overlapping quotes can all be highlighted. */
export function segmentRequest(text: string, findings: Finding[]): Segment[] {
  const ranges = findings.flatMap((f) => {
    const start = f.evidenceQuote ? text.indexOf(f.evidenceQuote) : -1;
    return start < 0 ? [] : [{ id: f.id, status: f.status, start, end: start + f.evidenceQuote!.length }];
  });
  const cuts = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((start, i) => {
    const covering = ranges.filter((r) => r.start <= start && r.end >= cuts[i + 1]);
    return {
      text: text.slice(start, cuts[i + 1]),
      findingIds: covering.map((r) => r.id),
      status: !covering.length ? null : covering.some((r) => r.status === "unclear") ? "unclear" : "confirmed",
    };
  });
}
