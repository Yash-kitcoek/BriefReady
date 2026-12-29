// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { basicCompare, firstScope, nextBaseline, scopeFromFindings, verifyChanges } from "@/lib/compare";
import { calculateEstimate, changeImpact, EMPTY_ESTIMATE, excludedFromEstimate } from "@/lib/estimate";
import { fullText, proposalText, scopeText } from "@/lib/export";
import { fingerprints, matchPrint, seal, shortPrint } from "@/lib/fingerprint";
import { history, historyText } from "@/lib/history";
import { changeMessage, clarificationMessage, confirmedTitles } from "@/lib/messages";
import { basicScan } from "@/lib/basic-scan";
import { buildReview } from "@/lib/review";
import { createProject, EXAMPLE_CHANGE, EXAMPLES, exampleProject, isEdited, withNewReview } from "@/lib/project";
import { readiness } from "@/lib/readiness";
import { createResponseCode, createShare, openShare, readResponseCode } from "@/lib/share";
import { ago, agreedDate, projectKind, projectStatus, waitingChanges } from "@/lib/status";
import { deleteProject, listProjects, loadProject, loadSettings, parseProjectFile, saveProject, saveSettings } from "@/lib/storage";
import type { Baseline, ChangeReview, Comparison, Project, ScopeItem } from "@/lib/types";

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
  it("links a new request to an earlier maybe when the model forgets to", () => {
    expect(verify({ topic: "payments" }).changes[0]).toMatchObject({ classification: "new", scopeItemId: "pay", originalState: "Raised earlier but never agreed: Card payments" });
    expect(verify({ topic: "features" }).changes[0].scopeItemId).toBeNull();
    expect(verify({ topic: "deadline" }).changes[0].scopeItemId).toBeNull();
  });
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
    expect(loadProject(p.id)).toEqual(p);
    expect(listProjects()).toHaveLength(1);
    deleteProject(p.id);
    expect(listProjects()).toEqual([]);
    expect(loadProject(p.id)).toBeNull();
  });
  it("keeps a project between pages when the browser refuses to save it", () => {
    const p = exampleProject();
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(saveProject(p)).toBe(false);
    full.mockRestore();
    expect(loadProject(p.id)).toEqual(p);
    expect(listProjects()).toEqual([p]);
    expect(saveProject(p)).toBe(true);
    expect(listProjects()).toHaveLength(1);
    deleteProject(p.id);
    expect(listProjects()).toEqual([]);
  });
  it("remembers settings and survives damaged ones", () => {
    expect(loadSettings()).toEqual({ name: "", estimate: { rate: 0, currency: "USD", hoursPerDay: 8, bufferPercent: 0 } });
    const mine = { name: "Asha", estimate: { rate: 900, currency: "INR", hoursPerDay: 6, bufferPercent: 10 } };
    expect(saveSettings(mine)).toBe(true);
    expect(loadSettings()).toEqual(mine);
    localStorage.setItem("briefready:settings", '{"name":5}');
    expect(loadSettings().name).toBe("");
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
  const make = (text: string) => createProject({ originalRequest: text, messages: [], review: buildReview(basicScan(text), text, "basic") });
  expect(EXAMPLES.map((e) => make(e.text).name)).toEqual(["Website for small clothing business", "Website for small consulting business", "Online shop"]);
  expect(make("Thanks for the call.").name).toBe("New project");
  const p = make(EXAMPLES[1].text);
  expect(parseProjectFile(JSON.stringify({ ...p, name: EXAMPLES[1].text.slice(0, 60) }))!.name).toBe("Website for small consulting business");
  expect(parseProjectFile(JSON.stringify({ ...p, name: "My own name" }))!.name).toBe("My own name");
});

const bakery = () => createProject({ originalRequest: EXAMPLES[2].text, messages: [], review: buildReview(basicScan(EXAMPLES[2].text), EXAMPLES[2].text, "basic") });

describe("projects saved by an earlier version", () => {
  /** The shape before criteria, boundaries, settled points and extra hours existed. */
  function oldFile() {
    const p = JSON.parse(JSON.stringify(bakery()));
    for (const list of [p.review.checklist, p.draft.checklist]) for (const i of list) delete i.criteria;
    delete p.draft.boundaries; delete p.draft.settled; delete p.estimate.hoursPerDay;
    p.draft.brief.push({ key: "excluded", label: "Not included", fields: [{ value: "Blog, edited by me", state: "confirmed", sourceFindingIds: ["f9"], edited: true }] });
    p.changeReviews = [{ mode: "basic", changes: [], needsReview: [], id: "r", createdAt: "", baselineVersion: 1, message: "", reply: null, resultVersion: null }];
    return p;
  }
  it("open with suggestions and keep the user's own lines", () => {
    const p = parseProjectFile(JSON.stringify(oldFile()))!;
    expect(p.draft.checklist.every((i) => i.criteria.length > 0)).toBe(true);
    expect(p.draft.brief.some((s) => s.key === "excluded")).toBe(false);
    expect(p.draft.boundaries.filter((b) => b.kind === "exclusion" && b.confirmed).map((b) => b.text)).toEqual(["Blog, edited by me"]);
    expect(p).toMatchObject({ estimate: { hoursPerDay: 8 }, changeReviews: [{ hours: {} }], draft: { settled: [] } });
  });
  it("do not get removed suggestions back the next time they are opened", () => {
    const p = parseProjectFile(JSON.stringify(oldFile()))!;
    const cleared = { ...p, draft: { ...p.draft, boundaries: [], checklist: p.draft.checklist.map((i) => ({ ...i, criteria: [] })) } };
    expect(parseProjectFile(JSON.stringify(cleared))).toEqual(cleared);
  });
});

it("knows when a new analysis would lose the user's work", () => {
  const p = parseProjectFile(JSON.stringify(exampleProject()))!;
  expect(isEdited(p)).toBe(false);
  expect(isEdited({ ...p, draft: { ...p.draft, tone: "friendly" } })).toBe(false);
  expect(isEdited({ ...p, draft: { ...p.draft, settled: ["deadline"] } })).toBe(true);
  expect(isEdited({ ...p, draft: { ...p.draft, boundaries: p.draft.boundaries.slice(1) } })).toBe(true);
});

it("moves from not ready to ready to quote as points are settled", () => {
  let p = exampleProject();
  const draft = (change: Partial<Project["draft"]>) => { p = { ...p, draft: { ...p.draft, ...change } }; };
  const start = readiness(p);
  expect(start).toMatchObject({ label: "Not ready to quote", next: { tab: "client" } });
  expect(start.blockers).toBeGreaterThan(0);
  expect(start.total - start.settled).toBe(start.pending);

  const open = p.review.findings.filter((f) => f.status !== "confirmed");
  draft({ settled: open.filter((f) => f.impact === "high").map((f) => f.decisionKey) });
  expect(readiness(p)).toMatchObject({ label: "Nearly ready to quote", blockers: 0 });
  draft({ settled: open.map((f) => f.decisionKey) });
  expect(readiness(p)).toMatchObject({ pending: 0, label: "Nearly ready to quote", next: { text: expect.stringContaining("into the brief"), tab: "brief" } });
  draft({ brief: p.draft.brief.map((s) => ({ ...s, fields: s.fields.map((f) => ({ ...f, edited: true })) })) });
  expect(readiness(p).next.text).toContain("Confirm or remove");
  draft({ boundaries: p.draft.boundaries.map((b) => ({ ...b, confirmed: true })) });
  expect(readiness(p)).toMatchObject({ label: "Ready to quote", next: { tab: "estimate" } });
  p = { ...p, estimate: { ...p.estimate, hours: Object.fromEntries(p.draft.checklist.map((i) => [i.id, 5])) } };
  expect(readiness(p).next.button).toBe("Share the brief");
});

it("puts confirmed exclusions into the first scope version, once", () => {
  const p = exampleProject();
  const payments = p.draft.boundaries.find((b) => b.text.startsWith("Online payments"))!;
  expect(firstScope(p)).toEqual(scopeFromFindings(p.review.findings));
  const confirmed = p.draft.boundaries.map((b) => (b.kind === "exclusion" ? { ...b, confirmed: true } : b));
  const scope = firstScope({ ...p, draft: { ...p.draft, boundaries: confirmed } });
  expect(scope.filter((i) => /payments/i.test(i.title))).toEqual([expect.objectContaining({ id: payments.findingId, kind: "excluded" })]);
  expect(scope.find((i) => i.title.startsWith("Hosting"))).toMatchObject({ kind: "excluded" });
  expect(new Set(scope.map((i) => i.id)).size).toBe(scope.length);
});

describe("effect of a scope change", () => {
  const changes = compare("Please add an admin dashboard and a newsletter. Keep the contact form.");
  const id = (name: string) => changes.find((c) => c.requirement === name)!.id;
  const review: ChangeReview = { mode: "basic", changes, needsReview: [], id: "r", createdAt: "2027-01-01", baselineVersion: 1, message: "", reply: null, resultVersion: null, declined: false, hours: { [id("Admin dashboard")]: 10, [id("Contact form")]: 99 } };
  const estimate = { ...EMPTY_ESTIMATE, rate: 50, bufferPercent: 20, expenses: 400, currency: "INR" };

  it("counts only new and changed work, with the freelancer's own numbers", () => {
    const impact = changeImpact(review, estimate);
    expect(impact.extra.map((c) => c.requirement).sort()).toEqual(["Admin dashboard", "Newsletter"]);
    expect(impact).toMatchObject({ hours: 10, total: 600, days: 2 });
    expect(impact.unestimated.map((c) => c.requirement)).toEqual(["Newsletter"]);
    expect(changeImpact(review, { ...estimate, hoursPerDay: 0 }).days).toBeNull();
  });
  it("writes a proposal that promises nothing", () => {
    const text = proposalText({ ...exampleProject(), estimate }, review);
    expect(text).toContain("- Admin dashboard (new): 10 h, INR 500.00");
    expect(text).toContain("- Newsletter (new): not estimated yet");
    expect(text).toContain("Extra cost: INR 600.00");
    expect(text).toContain("about 2 working days");
    expect(text).toContain("not a fixed price or a guaranteed date");
    expect(text).toContain("stays as it is until you approve");
    expect(text).not.toContain("Contact form");
  });
});

it("marks unconfirmed lines and checks in the export and on the client's page", async () => {
  const p = bakery();
  const { url } = await createShare(p, "https://x.test");
  const { shared } = (await openShare(new URL(url).hash))!;
  const lines = (label: string) => shared.brief.find((s) => s.label === label)!.lines;
  expect(lines("Exclusions")[0]).toBe('Blog: "No blog please."');
  expect(lines("Assumptions").every((l) => l.endsWith("(not confirmed yet)"))).toBe(true);
  expect(lines("When each item is done").length).toBeGreaterThan(0);
  const text = fullText(p);
  expect(text).toContain("## Dependencies");
  expect(text).toContain("(not confirmed yet)");
  expect(text).toContain("  - Done when: ");
  expect(url.length).toBeLessThan(8_000);
});

describe("dashboard", () => {
  const p = exampleProject();
  const v1: Baseline = { version: 1, createdAt: "", note: "", items: SCOPE };
  const asked = (message: string, part: Partial<ChangeReview> = {}): Project => ({ ...p, baselines: [v1], changeReviews: [{ mode: "basic", changes: compare(message), needsReview: [], id: "r", createdAt: "", baselineVersion: 1, message, reply: null, resultVersion: null, hours: {}, declined: false, ...part }] });
  it("shows a change as waiting until it is agreed or turned down", () => {
    expect(waitingChanges(asked("Please add an admin dashboard."))).toHaveLength(1);
    expect(projectStatus(asked("Please add an admin dashboard.")).label).toBe("Change waiting");
    for (const project of [asked("Please add an admin dashboard.", { declined: true }), asked("Please add an admin dashboard.", { resultVersion: 2 }), asked("Please keep the contact form.")])
      expect(projectStatus(project).label).toBe("Scope agreed");
    expect(projectStatus(p).label).toBe("In progress");
  });
  it("picks an icon from the project type, then from the words", () => {
    expect(projectKind({ ...p, template: "design" })).toBe("design");
    expect(projectKind(p)).toBe("website");
    expect(EXAMPLES.map((e) => projectKind(createProject({ originalRequest: e.text, messages: [], review: buildReview(basicScan(e.text), e.text, "basic") })))).toEqual(["website", "website", "ecommerce"]);
  });
  it("says how long ago in words", () => {
    const now = Date.parse("2027-01-31T12:00:00Z");
    expect(["2027-01-31T11:59:50Z", "2027-01-31T11:30:00Z", "2027-01-31T09:00:00Z", "2027-01-30T12:00:00Z", "2027-01-29T12:00:00Z", "2027-01-10T12:00:00Z", "2026-11-01T12:00:00Z"].map((t) => ago(t, now)))
      .toEqual(["just now", "30 minutes ago", "3 hours ago", "yesterday", "2 days ago", "3 weeks ago", "3 months ago"]);
  });
});

describe("version fingerprints", () => {
  const v = (version: number, title: string): Baseline => ({ version, createdAt: `2027-01-0${version}`, note: "n", items: [{ id: "a", title, topic: "features", kind: "included" }] });
  const three = [v(1, "Blog"), v(2, "Blog and shop"), v(3, "Shop")];
  it("change when that version or an earlier one changes, and only then", async () => {
    const before = await fingerprints(three);
    expect(new Set(before).size).toBe(3);
    expect(before.every((p) => /^[0-9a-f]{64}$/.test(p))).toBe(true);
    expect(await fingerprints(structuredClone(three))).toEqual(before);
    const after = await fingerprints([three[0], v(2, "Blog and app"), three[2]]);
    expect(after.map((p, i) => p === before[i])).toEqual([true, false, false]);
    for (const change of [{ kind: "excluded" as const }, { topic: "payments" as const }]) {
      const items = [{ ...three[0].items[0], ...change }];
      expect((await fingerprints([{ ...three[0], items }]))[0]).not.toBe(before[0]);
    }
  });
  it("stay the same after saving and loading, and show an edited project file", async () => {
    const first = await seal([], { version: 1, createdAt: "2027-01-01", note: "", items: [{ kind: "included", topic: "other", title: " Logo ", id: "x" }] });
    const p = parseProjectFile(JSON.stringify({ ...exampleProject(), baselines: [first, await seal([first], v(2, "Logo"))] }))!;
    expect(await fingerprints(p.baselines)).toEqual(p.baselines.map((b) => b.fingerprint));
    p.baselines[0].items[0].title = "Logo and website";
    expect((await fingerprints(p.baselines)).map((f, i) => f === p.baselines[i].fingerprint)).toEqual([false, false]);
  });
  it("can be found in an old message", async () => {
    const prints = await fingerprints(three);
    const [one] = await Promise.all([seal([], three[0])]);
    expect(matchPrint(scopeText("Shop", one), prints)).toBe(0);
    expect(matchPrint(`Hi, you sent ${shortPrint(prints[2]).toUpperCase()} last week`, prints)).toBe(2);
    expect(matchPrint(prints[1], prints)).toBe(1);
    expect(matchPrint("0000 1111 2222 3333", prints)).toBe("none");
    expect(matchPrint("Call me on 98765 43210", prints)).toBe("no fingerprint");
  });
});

describe("history", () => {
  const review: ChangeReview = { mode: "ai", changes: compare("Please add an admin dashboard."), needsReview: [], id: "r", createdAt: "2027-01-05T10:00:00Z", baselineVersion: 1, message: "Please add an\nadmin dashboard.", reply: null, resultVersion: null, declined: true, declinedAt: "2027-01-06T10:00:00Z", hours: {} };
  const p: Project = {
    ...exampleProject(), createdAt: "2027-01-01T10:00:00Z",
    shares: [{ id: "s", hash: "h", createdAt: "2027-01-02T10:00:00Z", expiresAt: "2027-01-16T10:00:00Z" }],
    responses: [{ hash: "h", decision: "approved", name: "Asha", comment: "Looks good", respondedAt: "2027-01-03T10:00:00Z" }],
    baselines: [{ version: 1, createdAt: "2027-01-04T10:00:00Z", note: "First agreed scope", items: SCOPE, fingerprint: "ab".repeat(32) }],
    changeReviews: [review],
  };
  it("lists everything in order, with who did it", () => {
    expect(history(p).map((e) => [e.title, e.who.split(" (")[0]])).toEqual([
      ["Request received and analysed", "Client"], ["Brief shared with the client", "You"], ["Client approved the brief, copy 1", "Asha"],
      ["Scope version 1 saved", "You"], ["New message compared with the scope", "Client"], ["Changes turned down, version 1 kept", "You"],
    ]);
    const text = historyText(p);
    expect(text).toContain("## 2027-01-04 10:00 UTC: Scope version 1 saved");
    expect(text).toContain("- Fingerprint: abab abab abab abab");
    expect(text).toContain("name typed by the client");
    expect(text).toContain("- By: Freelancer");
    expect(text).not.toContain("By: You");
    expect(text).toContain("- “Please add an admin dashboard.”");
    expect(fullText(p)).toContain(text);
  });
  it("copes with projects saved before dates were recorded", () => {
    const old = parseProjectFile(JSON.stringify({ ...p, createdAt: undefined }))!;
    expect(history(old)[0]).toMatchObject({ at: null, title: "Request received and analysed" });
    expect(historyText(old)).toContain("Date not recorded");
  });
  it("shows the client's date and where the brief is", () => {
    expect(agreedDate(p)).toBe("1 June 2027");
    expect(agreedDate({ ...p, baselines: [] })).toBeNull();
    expect(agreedDate(bakery())).toBe("15 March 2027");
    expect(proposalText({ ...p, estimate: { ...p.estimate, rate: 1 } }, review)).toMatch(/agreed date is 1 June 2027[^]*fingerprint abab abab abab abab/);
    const share = { id: "s", hash: "h", createdAt: "", expiresAt: "9999" };
    const status = (part: Partial<Project>) => projectStatus({ ...exampleProject(), shares: [share], ...part }).label;
    expect(status({})).toBe("With the client");
    expect(status({ shares: [{ ...share, expiresAt: "2020" }] })).toBe("In progress");
    expect(status({ responses: p.responses })).toBe("Approved by client");
    expect(status({ responses: [...p.responses, { ...p.responses[0], decision: "changes" }] })).toBe("Changes requested");
  });
});
