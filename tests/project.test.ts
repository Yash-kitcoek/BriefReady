// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { basicCompare, nextBaseline, scopeFromFindings, verifyChanges } from "@/lib/compare";
import { calculateEstimate, EMPTY_ESTIMATE, excludedFromEstimate } from "@/lib/estimate";
import { fullText } from "@/lib/export";
import { changeMessage, clarificationMessage, confirmedTitles } from "@/lib/messages";
import { basicScan } from "@/lib/basic-scan";
import { buildReview } from "@/lib/review";
import { createProject, EXAMPLE_CHANGE, EXAMPLES, exampleProject, withNewReview } from "@/lib/project";
import { createResponseCode, createShare, openShare, readResponseCode } from "@/lib/share";
import { deleteProject, listProjects, loadActive, parseProjectFile, saveProject } from "@/lib/storage";
import type { Baseline, Comparison, ScopeItem } from "@/lib/types";

const SCOPE: ScopeItem[] = [
  { id: "home", title: "Home page", topic: "deliverables", kind: "included" },
  { id: "form", title: "Contact form", topic: "features", kind: "included" },
  { id: "blog", title: "Blog", topic: "features", kind: "excluded" },
  { id: "pay", title: "Card payments", topic: "payments", kind: "undecided" },
  { id: "date", title: "Delivery date: Launch by 1 June 2027.", topic: "deadline", kind: "included" },
];
const compare = (message: string, scope = SCOPE) => verifyChanges(basicCompare(message, scope), scope, message, "basic").changes;
const label = (message: string, scope = SCOPE) => compare(message, scope).map((c) => [c.requirement, c.classification]);

describe("scope comparison", () => {
  it.each([
    ["Please add an admin dashboard.", "Admin dashboard", "new"],
    ["Please keep the contact form.", "Contact form", "existing"],
    ["Please change the contact form to ask for a phone number.", "Contact form", "modified"],
    ["We don't need the contact form.", "Contact form", "removed"],
    ["Please remove the contact form.", "Contact form", "removed"],
    ["Please add a blog.", "Blog", "new"],
    ["Please add a payment gateway.", "Online payments", "new"],
    ["Maybe we need a newsletter.", "Newsletter", "uncertain"],
    ["We must launch by 1 May 2027.", "Date: 1 May 2027", "modified"],
    ["Confirming launch by 1 June 2027.", "Date: 1 June 2027", "existing"],
  ])("%s", (message, requirement, classification) => expect(label(message)).toContainEqual([requirement, classification]));

  it("does not treat small talk as a scope change", () => expect(compare("Thanks, the draft looks great!")).toEqual([]));
  it("separates earlier maybes and exclusions from brand-new work", () => {
    const states = Object.fromEntries(compare("Please add a blog, payments and an admin dashboard.").map((c) => [c.requirement, c.originalState]));
    expect(states["Online payments"]).toContain("never agreed");
    expect(states["Blog"]).toContain("not included");
    expect(states["Admin dashboard"]).toBe("Not in the original scope");
  });
  it("classifies the demo message", () => {
    const scope = scopeFromFindings(exampleProject().review.findings);
    expect(label(EXAMPLE_CHANGE, scope)).toEqual([["Admin dashboard", "new"], ["Inventory management", "new"], ["Online payments", "new"]]);
  });

  const change = (c: Partial<Comparison["changes"][number]>): Comparison => ({ changes: [{ classification: "new", requirement: "X", topic: "features", scopeItemId: null, evidenceQuote: "add X", why: "w", potentialImpact: "p", impact: "medium", action: "a", ...c }] });
  const verify = (c: Partial<Comparison["changes"][number]>) => verifyChanges(change(c), SCOPE, "Please add X", "ai");
  it("rejects a change whose quote is not in the message", () => expect(verify({ evidenceQuote: "build X" })).toMatchObject({ changes: [], needsReview: ["X"] }));
  it("asks for review when the model links to an item that does not exist", () => expect(verify({ classification: "existing", scopeItemId: "nope" }).changes[0]).toMatchObject({ classification: "uncertain", scopeItemId: null }));
  it("does not accept 'existing' for something never agreed", () => expect(verify({ classification: "existing", scopeItemId: "pay" }).changes[0].classification).toBe("new"));
  it("does not call an agreed item new", () => expect(verify({ classification: "new", scopeItemId: "home" }).changes[0].classification).toBe("uncertain"));
});

it("builds the next version from accepted changes and leaves the first untouched", () => {
  const v1: Baseline = { version: 1, createdAt: "2027-01-01", note: "", items: SCOPE };
  const before = JSON.stringify(v1);
  const changes = compare("Please add payments and an admin dashboard. Remove the contact form.").map((c) => ({ ...c, accepted: c.requirement !== "Admin dashboard" }));
  const v2 = nextBaseline(v1, changes, "n", "2027-02-01");
  expect(JSON.stringify(v1)).toBe(before);
  expect(v2.version).toBe(2);
  expect(v2.items.find((i) => i.id === "pay")).toMatchObject({ title: "Online payments", kind: "included" });
  expect(v2.items.find((i) => i.id === "form")!.kind).toBe("excluded");
  expect(v2.items.some((i) => i.title === "Admin dashboard")).toBe(false);
});

describe("messages", () => {
  const p = exampleProject();
  const make = (tone: "professional" | "friendly" | "concise", questions = p.draft.questions) => clarificationMessage(tone, questions, confirmedTitles(p));
  it("asks every question once, critical ones first, in each tone", () => {
    for (const tone of ["professional", "friendly", "concise"] as const) {
      const text = make(tone);
      for (const q of p.draft.questions) expect(text.split(q.question)).toHaveLength(2);
      expect(text).toMatch(/1\. Which pages/);
    }
    expect(new Set([make("professional"), make("friendly"), make("concise")]).size).toBe(3);
  });
  it("mentions confirmed work only, never the tentative payments as noted", () => {
    expect(make("professional")).toContain("I have noted: website and contact section.");
  });
  it("leaves out removed questions and copes with none", () => {
    expect(make("concise", p.draft.questions.slice(1))).not.toContain(p.draft.questions[0].question);
    expect(make("concise", [])).toContain("no open questions");
  });
  it("names only real changes in the change reply", () => {
    expect(changeMessage(compare("Please add an admin dashboard. Keep the contact form."))).toMatch(/admin dashboard is not part/);
    expect(changeMessage(compare("Keep the contact form please."))).toContain("nothing changes");
  });
});

it("calculates the estimate and leaves unsettled work out", () => {
  const item = (id: string) => ({ id, text: id, sourceFindingIds: [], checked: false });
  expect(calculateEstimate([item("a"), item("b")], { ...EMPTY_ESTIMATE, hours: { a: 10, gone: 99 }, rate: 50, bufferPercent: 20, expenses: 30 }))
    .toMatchObject({ hours: 10, work: 500, buffer: 100, total: 630, unestimated: [item("b")] });
  expect(excludedFromEstimate(exampleProject().review.findings).map((f) => f.title)).toContain("Online payments");
});

describe("saving", () => {
  beforeEach(() => localStorage.clear());
  it("restores a project with its edits, lists it and deletes it", () => {
    const p = { ...exampleProject(), name: "Edited" };
    p.draft = { ...p.draft, message: "my words" };
    expect(saveProject(p)).toBe(true);
    expect(loadActive()).toEqual(p);
    expect(listProjects()).toHaveLength(1);
    deleteProject(p.id);
    expect(listProjects()).toEqual([]);
    expect(loadActive()).toBeNull();
  });
  it("ignores damaged data and foreign files", () => {
    localStorage.setItem("briefready:project:x", "{broken");
    expect(listProjects()).toEqual([]);
    expect(parseProjectFile('{"schema":1}')).toBeNull();
    const p = exampleProject();
    expect(parseProjectFile(JSON.stringify(p))).toEqual(p);
  });
  it("keeps scope versions when the request is analysed again", () => {
    const p = { ...exampleProject(), baselines: [{ version: 1, createdAt: "", note: "", items: SCOPE }] };
    p.draft = { ...p.draft, message: "old" };
    const next = withNewReview(p, p.review);
    expect(next.baselines).toEqual(p.baselines);
    expect(next.draft.message).toBeNull();
  });
});

describe("client review link", () => {
  it("round-trips the brief and records an answer for that brief only", async () => {
    const p = { ...exampleProject(), name: "Café ☕ नमस्ते" };
    const { url, share } = await createShare(p, "https://x.test");
    const opened = await openShare(new URL(url).hash);
    expect(opened!.shared.name).toBe(p.name);
    expect(opened!.hash).toBe(share.hash);
    const reply = { hash: opened!.hash, decision: "approved" as const, name: "Asha", comment: "", respondedAt: "2027-01-01T00:00:00Z" };
    const code = await createResponseCode(reply);
    expect(await readResponseCode(code, p)).toContain("different brief");
    expect(await readResponseCode(code, { ...p, shares: [share] })).toEqual(reply);
    expect(await readResponseCode(code, { ...p, shares: [share], responses: [reply] })).toContain("already recorded");
    expect(await readResponseCode("garbage", p)).toContain("not a valid");
  });
  it("rejects a cut-off link", async () => {
    const { url } = await createShare(exampleProject(), "https://x.test");
    expect(await openShare(new URL(url).hash.slice(0, -20))).toBeNull();
  });
});

it("exports edits, the score and an honest approval line", () => {
  const p = exampleProject();
  p.draft = { ...p.draft, brief: p.draft.brief.map((s) => (s.key === "timeline" ? { ...s, fields: [{ ...s.fields[0], value: "1 June" }] } : s)) };
  const text = fullText(p);
  expect(text).toContain("- 1 June");
  expect(text).toContain("Not approved by the client");
  expect(text).toContain("basic keyword scan, not AI");
  expect(text).toMatch(/Scope clarity: \d+\/100/);
});

it("names projects after the work, and repairs old cut-off names", () => {
  const make = (text: string) => createProject({ originalRequest: text, review: buildReview(basicScan(text), text, "basic") });
  expect(EXAMPLES.map((e) => make(e.text).name)).toEqual(["Website for small clothing business", "Website for small consulting business", "Online shop"]);
  expect(make("Thanks for the call.").name).toBe("New project");
  const p = make(EXAMPLES[1].text);
  expect(parseProjectFile(JSON.stringify({ ...p, name: EXAMPLES[1].text.slice(0, 60) }))!.name).toBe("Website for small consulting business");
  expect(parseProjectFile(JSON.stringify({ ...p, name: "My own name" }))!.name).toBe("My own name");
});
