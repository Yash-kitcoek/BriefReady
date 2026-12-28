import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { basicScan } from "@/lib/basic-scan";
import { basicCompare, verifyChanges } from "@/lib/compare";
import { findOffsets } from "@/lib/evidence";
import { buildReview } from "@/lib/review";
import { AnalyzeResponseSchema, CompareResponseSchema, type CompareResponse, type Finding, type Review } from "@/lib/types";
import { CASES, CHANGE_CASES, NEW_CASES, SCOPE, type Case } from "./dataset";

// EVAL_URL=https://... measures a deployment, with real AI if it is enabled there. Otherwise the local basic scan.
// Replies are saved as they arrive, so a run stopped by the daily AI limit continues where it ended with EVAL_RESUME=1.
// EVAL_REPLAY=1 scores the saved replies again, without any calls.
const url = process.env.EVAL_URL;
const SAVED = "evals/last-reviews.json";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Saved = { reviews: Record<string, Review>; changes: Record<string, CompareResponse>; ms: Record<string, number>; failed: string[] };
const EMPTY = { mode: "ai" as const, findings: [], needsReview: [], brief: [], checklist: [], questions: [] };

/** One at a time with pauses: the free Groq tier allows 8,000 tokens a minute. */
async function ask(path: string, body: unknown, id: string, saved: Saved): Promise<unknown> {
  for (let tries = 0; tries < 4; tries++) {
    const started = Date.now();
    const res = await fetch(`${url}/api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 502) { saved.failed.push(id); return null; }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const reply = await res.json();
    if ((reply.review ?? reply).mode === "ai") {
      saved.ms[id] = Date.now() - started;
      await sleep(25_000);
      return reply;
    }
    await sleep(60_000);
  }
  throw new Error(`AI limit reached at "${id}". Run again later with EVAL_RESUME=1.`);
}

async function collect(cases: Case[]): Promise<Saved> {
  if (!url && !process.env.EVAL_REPLAY)
    return {
      reviews: Object.fromEntries(cases.map((c) => [c.id, buildReview(basicScan(c.text), c.text, "basic")])),
      changes: Object.fromEntries(CHANGE_CASES.map((c) => [c.id, verifyChanges(basicCompare(c.text, SCOPE), SCOPE, c.text, "basic")])),
      ms: {}, failed: [],
    };
  const keep = (process.env.EVAL_REPLAY || process.env.EVAL_RESUME) && existsSync(SAVED);
  const saved: Saved = keep ? JSON.parse(readFileSync(SAVED, "utf8")) : { reviews: {}, changes: {}, ms: {}, failed: [] };
  if (process.env.EVAL_REPLAY) return saved;
  const save = () => writeFileSync(SAVED, JSON.stringify(saved));
  // New requests first: they matter most if the daily limit stops the run.
  for (const c of [...cases].reverse()) {
    if (saved.reviews[c.id]) continue;
    const reply = await ask("analyze", { requestText: c.text }, c.id, saved);
    saved.reviews[c.id] = reply ? AnalyzeResponseSchema.parse(reply).review : EMPTY;
    save();
  }
  for (const c of CHANGE_CASES) {
    if (saved.changes[c.id]) continue;
    const reply = await ask("compare", { message: c.text, scope: SCOPE }, c.id, saved);
    saved.changes[c.id] = reply ? CompareResponseSchema.parse(reply) : { mode: "ai", changes: [], needsReview: [] };
    save();
  }
  return saved;
}

const pct = (a: number, b: number) => `${a}/${b} (${b ? Math.round((100 * a) / b) : 0}%)`;

function scoreRequests(name: string, cases: Case[], reviews: Saved["reviews"]) {
  let found = 0, expected = 0, rightDecision = 0, falsePositives = 0, quotes = 0, validQuotes = 0, rejected = 0, duplicates = 0;
  let gapsFound = 0, gapsExpected = 0, falseGaps = 0, open = 0, wronglyConfirmed = 0;
  const notes: string[] = [];

  for (const c of cases) {
    const { findings, needsReview, questions } = reviews[c.id];
    rejected += needsReview.length;
    const explicit = findings.filter((f) => f.status !== "missing");
    const used = new Set<Finding>();
    const hits = (f: Finding, m: RegExp) => m.test(f.title) || m.test(f.evidenceQuote ?? "");
    // Title matches first: a whole-sentence quote can mention several points.
    for (const p of c.points) {
      expected++;
      const settled = p.decision === "required" || p.decision === "excluded";
      if (!settled) open++;
      const options = explicit.filter((f) => !used.has(f) && hits(f, p.match));
      const best = options.find((f) => p.match.test(f.title) && f.decision === p.decision) ?? options.find((f) => p.match.test(f.title)) ?? options.find((f) => f.decision === p.decision && (["deadline", "budget", "content", "approval", "revisions"].includes(f.topic) || f.evidenceQuote!.split(/\s+/).length <= 6));
      if (!best) { notes.push(`${c.id}: missed ${p.match} (${p.decision})`); continue; }
      used.add(best);
      found++;
      if (best.decision === p.decision) rightDecision++;
      else notes.push(`${c.id}: ${best.title} is ${best.decision}, expected ${p.decision}`);
      if (!settled && best.status === "confirmed") wronglyConfirmed++;
    }
    for (const f of explicit) {
      quotes++;
      if (findOffsets(c.text, f.evidenceQuote!).length) validQuotes++;
      if (used.has(f)) continue;
      falsePositives++;
      notes.push(`${c.id}: extra ${f.title} (${f.decision})`);
    }
    const gaps = new Set(findings.filter((f) => f.status === "missing").map((f) => f.topic));
    for (const t of c.unanswered) { gapsExpected++; if (gaps.has(t)) gapsFound++; else notes.push(`${c.id}: did not flag missing ${t}`); }
    for (const t of ["deliverables", "deadline", "content", "budget", "approval"] as const) if (gaps.has(t) && !c.unanswered.includes(t) && !c.either?.includes(t)) { falseGaps++; notes.push(`${c.id}: wrongly flagged missing ${t}`); }
    duplicates += questions.length - new Set(questions.map((q) => q.question)).size;
  }

  return [
    `## ${name}: ${cases.length} requests`,
    `Recall, explicit points found: ${pct(found, expected)}`,
    `Precision, findings that match a labelled point: ${pct(found, found + falsePositives)}`,
    `Decision correct, of points found: ${pct(rightDecision, found)}`,
    `Open points wrongly confirmed: ${wronglyConfirmed}/${open}`,
    `False positives: ${falsePositives}. False negatives: ${expected - found}`,
    `Quotes that are real: ${pct(validQuotes, quotes)}. Findings rejected for a bad quote: ${rejected}`,
    `Missing decisions flagged: ${pct(gapsFound, gapsExpected)}. Wrongly flagged: ${falseGaps}`,
    `Duplicate questions: ${duplicates}`,
    ...notes.map((n) => `- ${n}`), "",
  ];
}

function scoreChanges(changes: Saved["changes"]) {
  let expected = 0, found = 0, right = 0, extra = 0, extraWork = 0, caught = 0;
  const notes: string[] = [];
  for (const c of CHANGE_CASES) {
    const used = new Set<string>();
    for (const e of c.changes) {
      expected++;
      if (e.classification === "new") extraWork++;
      const options = changes[c.id].changes.filter((x) => !used.has(x.id) && (e.match.test(x.requirement) || e.match.test(x.evidenceQuote)));
      const best = options.find((x) => x.classification === e.classification) ?? options[0];
      if (!best) { notes.push(`${c.id}: missed ${e.match} (${e.classification})`); continue; }
      used.add(best.id);
      found++;
      if (best.classification === e.classification) { right++; if (e.classification === "new") caught++; }
      else notes.push(`${c.id}: ${best.requirement} is ${best.classification}, expected ${e.classification}`);
    }
    for (const x of changes[c.id].changes) if (!used.has(x.id)) { extra++; notes.push(`${c.id}: extra ${x.requirement} (${x.classification})`); }
  }
  return [
    `## Scope changes: ${CHANGE_CASES.length} messages`,
    `New work caught: ${pct(caught, extraWork)}`,
    `Changes found: ${pct(found, expected)}. Right label, of those found: ${pct(right, found)}`,
    `Extra entries: ${extra}`,
    ...notes.map((n) => `- ${n}`), "",
  ];
}

it("benchmark", async () => {
  const saved = await collect([...CASES, ...NEW_CASES]);
  const times = Object.values(saved.ms).sort((a, b) => a - b);
  const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
  const report = [
    `Mode: ${[...new Set([...Object.values(saved.reviews), ...Object.values(saved.changes)].map((r) => r.mode))].join(", ")}. No usable reply: ${saved.failed.length}`,
    times.length ? `Response time: median ${seconds(times[Math.floor(times.length / 2)])}, slowest ${seconds(times.at(-1)!)}\n` : "",
    ...scoreRequests("New text", NEW_CASES, saved.reviews),
    ...scoreRequests("Text used while tuning", CASES, saved.reviews),
    ...scoreRequests("All", [...CASES, ...NEW_CASES], saved.reviews).filter((l) => !l.startsWith("- ")),
    ...scoreChanges(saved.changes),
  ].join("\n");
  writeFileSync("evals/last-run.txt", report + "\n");
  if (process.env.EVAL_SHOW !== "0") console.log(report);
}, 7_200_000);
