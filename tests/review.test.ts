import { describe, expect, it } from "vitest";
import { basicScan } from "@/lib/basic-scan";
import { buildReview, segmentRequest } from "@/lib/review";
import { isRateLimited } from "@/lib/rate-limit";
import type { ProposedFinding } from "@/lib/types";

const TEXT = "We need Home, About and Contact pages. Make it modern. Launch ASAP.";
const finding = (f: Partial<ProposedFinding>): ProposedFinding => ({
  status: "confirmed", category: "deliverable", title: "Pages", detail: "d", evidenceQuote: "Home, About and Contact pages", impact: "medium", question: null, ...f,
});
const review = (...findings: ProposedFinding[]) => buildReview({ findings }, TEXT, "ai");
const section = (r: ReturnType<typeof review>, key: string) => r.brief.find((s) => s.key === key)!.fields;

describe("evidence rules", () => {
  it("keeps a verbatim quote and uses it in the brief", () => {
    const r = review(finding({}));
    expect(section(r, "deliverable")[0]).toMatchObject({ value: 'Pages: "Home, About and Contact pages"', state: "confirmed", sourceFindingIds: ["f1"] });
    expect(r.checklist).toHaveLength(1);
  });

  it.each([["paraphrased", "Home/About/Contact"], ["empty", "  "], ["null", null]])("rejects a %s quote everywhere", (_, evidenceQuote) => {
    const r = review(finding({ title: "Blog", evidenceQuote }));
    expect(r).toMatchObject({ findings: [], needsReview: ["Blog"], checklist: [], questions: [] });
    expect(JSON.stringify(r.brief)).not.toContain("Blog");
  });

  it("drops a quote attached to a missing finding", () => {
    expect(review(finding({ status: "missing", evidenceQuote: "invented" })).findings[0].evidenceQuote).toBeNull();
  });

  it("keeps unclear and missing points out of the brief and checklist", () => {
    const r = review(finding({ status: "unclear", category: "timeline", title: "Deadline", evidenceQuote: "ASAP", question: "When?" }));
    expect(section(r, "timeline")[0]).toMatchObject({ value: "To be confirmed", state: "to_confirm", sourceFindingIds: ["f1"] });
    expect(r.checklist).toEqual([]);
    expect(r.questions[0]).toMatchObject({ question: "When?", relatedFindingIds: ["f1"] });
  });

  it("removes duplicates but keeps distinct findings on one quote", () => {
    expect(review(finding({}), finding({}), finding({ title: "About page" })).findings).toHaveLength(2);
  });

  it("orders questions by impact, then scope before deadline before style", () => {
    const open = (category: ProposedFinding["category"], impact: ProposedFinding["impact"]) =>
      finding({ status: "missing", category, impact, title: `${category} ${impact}`, evidenceQuote: null, question: `${category}?` });
    const r = review(open("constraint", "high"), open("deliverable", "low"), open("timeline", "high"), open("deliverable", "high"));
    expect(r.questions.map((q) => q.question)).toEqual(["deliverable?", "timeline?", "constraint?", "deliverable?"]);
  });
});

it("splits overlapping highlights without changing the text", () => {
  const { findings } = review(finding({ evidenceQuote: "We need Home, About" }), finding({ status: "unclear", evidenceQuote: "About and Contact" }));
  const segments = segmentRequest(TEXT, findings);
  expect(segments.map((s) => s.text).join("")).toBe(TEXT);
  expect(segments.find((s) => s.text === "About")).toMatchObject({ findingIds: ["f1", "f2"], status: "unclear" });
});

describe("basic scan", () => {
  const scan = (text: string) => buildReview(basicScan(text), text, "basic");
  const has = (text: string, status: string, category: string) => scan(text).findings.some((f) => f.status === status && f.category === category);

  it("confirms nothing for a vague request", () => {
    const r = scan("Build a website.");
    expect(r.findings.every((f) => f.status === "missing")).toBe(true);
    expect(r.checklist).toEqual([]);
  });
  it("names the pages in the client's words", () => expect(scan("It should have Home, About and Contact pages.").checklist[0].text).toBe("Home, About and Contact pages"));
  it("confirms a stated date verbatim", () => {
    expect(scan("Launch by 15 March 2027.").findings.find((f) => f.category === "timeline")).toMatchObject({ status: "confirmed", evidenceQuote: "Launch by 15 March 2027." });
  });
  it("treats ASAP as unclear, never as a timeline", () => {
    expect(has("Launch ASAP.", "unclear", "timeline")).toBe(true);
    expect(has("Launch ASAP.", "confirmed", "timeline")).toBe(false);
  });
  it("does not turn an exclusion or a maybe into a feature", () => {
    expect(scan("We do not need a blog.").checklist).toEqual([]);
    expect(scan("Maybe we need a login.").checklist).toEqual([]);
  });
  it("reads a page list, a day-month date and a harmless without", () => {
    const text = "We want a shop so we can sell without phone calls.\nPages: Home, Menu.\nPhotos arrive by 10 January.";
    expect(scan(text).checklist[0].text).toBe("Pages: Home, Menu");
    expect(has(text, "confirmed", "timeline")).toBe(true);
    expect(has(text, "confirmed", "constraint")).toBe(false);
    expect(scan("We want a site without a blog.").checklist).toEqual([]);
  });
  it("only ever produces verifiable quotes", () => {
    const text = 'Hi,\nwe need a "fast" shop with checkout?\n\nBudget is $1.5k. We can send the logo.\nMust be user-friendly & done in 6 weeks!';
    expect(scan(text).needsReview).toEqual([]);
  });
});

it("limits one address without blocking another", () => {
  for (let i = 0; i < 15; i++) expect(isRateLimited("a", 0)).toBe(false);
  expect(isRateLimited("a", 1)).toBe(true);
  expect(isRateLimited("b", 1)).toBe(false);
  expect(isRateLimited("a", 11 * 60_000)).toBe(false);
});
