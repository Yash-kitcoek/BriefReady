import { describe, expect, it } from "vitest";
import { basicScan } from "@/lib/basic-scan";
import { correctFinding, isCorrected, rejectFinding, undoCorrection, type Corrected, type Correction } from "@/lib/correct";
import { fullText } from "@/lib/export";
import { history } from "@/lib/history";
import { createProject, isEdited } from "@/lib/project";
import { buildReview } from "@/lib/review";
import { scoreScope } from "@/lib/score";
import { agreedDate } from "@/lib/status";
import { parseProjectFile } from "@/lib/storage";
import type { Project } from "@/lib/types";

const TEXT = "We need a website with online payments and a blog. It should work on mobile. Maybe a gallery later.";
const make = () => createProject({ originalRequest: TEXT, messages: [], review: buildReview(basicScan(TEXT), TEXT, "basic") });
const find = (p: Project, title: string) => p.review.findings.find((f) => f.title === title)!;
const as = (p: Project, title: string, part: Partial<Correction> = {}): Correction => { const f = find(p, title); return { title: f.title, decision: f.decision, topic: f.topic, quote: f.evidenceQuote ?? "", question: f.question ?? "", ...part }; };
const ok = (r: Corrected | string) => { if (typeof r === "string") throw new Error(r); return r; };
const line = (p: Project, key: string, i = 0) => p.draft.brief.find((s) => s.key === key)!.fields[i];

/** A project the user has worked on: one edit of every kind. */
function worked() {
  const p = make();
  p.draft = {
    ...p.draft,
    brief: p.draft.brief.map((s) => ({ ...s, fields: s.fields.map((f, i) => (s.key === "timeline" || (s.key === "deliverable" && !i) ? { ...f, value: `my ${s.key}`, edited: true } : f)) })),
    checklist: p.draft.checklist.map((c) => (c.text === "Blog" ? { ...c, text: "Blog with comments", checked: true } : c.text === "Website" ? { ...c, criteria: [...c.criteria, "Loads fast"] } : c)),
    questions: p.draft.questions.slice(1).map((q, i) => (i ? q : { ...q, question: "My own question?" })),
    boundaries: [...p.draft.boundaries.slice(1).map((b, i) => (i ? b : { ...b, confirmed: true })), { id: "mine", kind: "assumption", text: "Mine", confirmed: true, note: "", findingId: null }],
    message: "My message", settled: ["deadline"],
  };
  p.estimate = { ...p.estimate, hours: { [p.draft.checklist.find((c) => c.text === "Website")!.id]: 12 } };
  return p;
}

describe("correcting a finding", () => {
  it("updates the score, brief, checklist and questions together", () => {
    const before = make();
    const { project: p, lost } = ok(correctFinding(before, find(before, "Online payments").id, as(before, "Online payments", { decision: "tentative" })));
    expect(lost).toEqual([]);
    expect(find(p, "Online payments")).toMatchObject({ status: "unclear", decision: "tentative", was: { decision: "required" } });
    const blog = ok(correctFinding(before, find(before, "Blog").id, as(before, "Blog", { decision: "ambiguous" }))).project;
    expect(scoreScope(blog.review.findings).score).toBeLessThan(scoreScope(before.review.findings).score);
    expect(before.draft.checklist.map((c) => c.text)).toContain("Online payments");
    expect(p.draft.checklist.map((c) => c.text)).toEqual(before.draft.checklist.map((c) => c.text).filter((t) => t !== "Online payments"));
    expect(JSON.stringify(p.draft.brief)).not.toContain("Online payments");
    expect(p.draft.questions.some((q) => q.relatedFindingIds.includes(find(p, "Online payments").id))).toBe(true);
    expect(p.draft.boundaries.some((b) => b.text.startsWith("Online payments: raised but not agreed"))).toBe(true);
    expect(p.draft.boundaries.some((b) => /payment provider account/.test(b.text))).toBe(false);
    expect(isEdited(p) && isCorrected(p)).toBe(true);
  });

  it("keeps every edit the user made elsewhere", () => {
    const before = worked();
    const { project: p, lost } = ok(correctFinding(before, find(before, "Online payments").id, as(before, "Online payments", { decision: "excluded" })));
    expect(lost).toEqual([]);
    expect([line(p, "deliverable"), line(p, "timeline")].map((f) => [f.value, f.edited])).toEqual([["my deliverable", true], ["my timeline", true]]);
    expect(p.draft.checklist.map((c) => [c.text, c.checked])).toEqual([["Blog with comments", true], ["Website", false]]);
    const website = (x: Project) => x.draft.checklist.find((c) => c.text === "Website")!;
    expect(website(p).criteria).toEqual(website(before).criteria);
    expect(p.estimate.hours[website(p).id]).toBe(12);
    expect(p.draft.questions.map((q) => q.question)).toContain("My own question?");
    // The removed question stays removed, and "which payment provider?" goes with the payments.
    expect(p.draft.questions).toHaveLength(before.draft.questions.length - 1);
    const kept = ok(correctFinding(before, find(before, "Online payments").id, as(before, "Online payments", { title: "Card payments" }))).project;
    expect(kept.review.findings.some((f) => f.topic === "payments" && f.status === "missing")).toBe(true);
    expect(p.draft.boundaries).toEqual(expect.arrayContaining(before.draft.boundaries.filter((b) => b.confirmed)));
    expect(p.draft).toMatchObject({ message: "My message", settled: ["deadline"] });
  });

  it("says which edits would go, instead of dropping them silently", () => {
    const p = worked();
    expect(ok(correctFinding(p, find(p, "Blog").id, as(p, "Blog", { decision: "ambiguous" }))).lost).toEqual(["Blog with comments"]);
    expect(ok(rejectFinding(p, find(p, "Website").id)).lost).toEqual(["my deliverable", "Website"]);
  });

  it("can be undone, also after a second correction and after saving", () => {
    const before = make();
    const id = find(before, "Blog").id;
    let p = ok(correctFinding(before, id, as(before, "Blog", { decision: "excluded" }))).project;
    p = ok(correctFinding(p, id, as(p, "Blog", { title: "News page", decision: "tentative" }))).project;
    p = parseProjectFile(JSON.stringify(p))!;
    expect(find(p, "News page").was).toMatchObject({ title: "Blog", decision: "required" });
    p = undoCorrection(p, id).project;
    expect(p.review.findings).toEqual(before.review.findings);
    expect(p.draft.checklist.map((c) => c.text).sort()).toEqual(before.draft.checklist.map((c) => c.text).sort());
    expect(isCorrected(p)).toBe(false);
  });

  it("takes a finding out and brings it back", () => {
    const before = make();
    const id = find(before, "Blog").id;
    const out = rejectFinding(before, id).project;
    expect(out.review.rejected).toHaveLength(1);
    expect(fullText(out)).not.toMatch(/- .*Blog: "/);
    expect(find(undoCorrection(out, id).project, "Blog")).toEqual(find(before, "Blog"));
  });
});

describe("adding a missed point", () => {
  const point: Correction = { title: "Launch date: 1 March", decision: "required", topic: "deadline", quote: "", question: "" };
  it("never shows it as the client's words", () => {
    const p = ok(correctFinding(make(), null, point)).project;
    expect(line(p, "timeline")).toMatchObject({ value: "Launch date: 1 March (added by the freelancer, not in the client's message)", state: "confirmed" });
    expect(p.review.findings.filter((f) => f.topic === "deadline")).toHaveLength(1); // No longer missing.
    expect(agreedDate(p)).toBe("1 March");
    expect(history(p)[0].lines).toContain("Added by the freelancer: Launch date: 1 March");
    expect(rejectFinding(p, p.review.findings.at(-1)!.id).project.review.rejected).toEqual([]);
  });
  it("keeps an answer the user had already typed into the brief", () => {
    const p = ok(correctFinding(worked(), null, point)).project;
    expect(p.draft.brief.find((s) => s.key === "timeline")!.fields.map((f) => f.value)).toEqual([expect.stringContaining("Launch date"), "my timeline"]);
    const again = ok(correctFinding(p, find(p, "Blog").id, as(p, "Blog", { title: "News" }))).project;
    expect(again.draft.brief.find((s) => s.key === "timeline")!.fields).toHaveLength(2);
  });
  it("accepts a quote only if the client wrote it", () => {
    const p = make();
    expect(correctFinding(p, null, { ...point, quote: "launch by 1 March" })).toContain("not in the client's message");
    expect(correctFinding(p, null, { ...point, title: "  " })).toContain("short name");
    expect(ok(correctFinding(p, null, { ...point, title: "Mobile", topic: "platform", quote: "work on mobile" })).project.review.findings.at(-1)).toMatchObject({ evidenceQuote: "work on mobile", offsets: [TEXT.indexOf("work on mobile")] });
    const chat = { ...p, messages: [{ from: "A", at: null, byClient: true, start: 0, end: 50 }, { from: "Me", at: null, byClient: false, start: 51, end: TEXT.length }] };
    expect(correctFinding(chat, null, { ...point, quote: "work on mobile" })).toContain("not in the client's message");
  });
});
