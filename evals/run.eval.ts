import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { basicScan } from "@/lib/basic-scan";
import { findOffsets } from "@/lib/evidence";
import { buildReview } from "@/lib/review";
import { AnalyzeResponseSchema, type Finding, type Review } from "@/lib/types";
import { CASES } from "./dataset";

// EVAL_URL=https://... measures a deployment, with real AI if it is enabled there. Otherwise the local basic scan.
const url = process.env.EVAL_URL;

async function analyse(text: string): Promise<Review> {
  if (!url) return buildReview(basicScan(text), text, "basic");
  const res = await fetch(`${url}/api/analyze`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ requestText: text }) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return AnalyzeResponseSchema.parse(await res.json()).review;
}

it("benchmark", async () => {
  const reviews = await Promise.all(CASES.map((c) => analyse(c.text)));
  let found = 0, expected = 0, rightDecision = 0, falsePositives = 0, quotes = 0, validQuotes = 0, rejected = 0, duplicates = 0;
  let gapsFound = 0, gapsExpected = 0, falseGaps = 0;
  const notes: string[] = [];

  CASES.forEach((c, i) => {
    const { findings, needsReview, questions } = reviews[i];
    rejected += needsReview.length;
    const explicit = findings.filter((f) => f.status !== "missing");
    const used = new Set<Finding>();
    const hits = (f: Finding, m: RegExp) => m.test(f.title) || m.test(f.evidenceQuote ?? "");
    // Title matches first: a whole-sentence quote can mention several points.
    for (const p of c.points) {
      expected++;
      const options = explicit.filter((f) => !used.has(f) && hits(f, p.match));
      const best = options.find((f) => p.match.test(f.title) && f.decision === p.decision) ?? options.find((f) => p.match.test(f.title)) ?? options.find((f) => f.decision === p.decision && (f.topic === "deadline" || f.topic === "budget" || f.topic === "content" || f.topic === "approval" || f.topic === "revisions"));
      if (!best) { notes.push(`${c.id}: missed ${p.match} (${p.decision})`); continue; }
      used.add(best);
      found++;
      if (best.decision === p.decision) rightDecision++;
      else notes.push(`${c.id}: ${best.title} is ${best.decision}, expected ${p.decision}`);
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
    for (const t of ["deliverables", "deadline", "content", "budget", "approval"] as const) if (gaps.has(t) && !c.unanswered.includes(t)) { falseGaps++; notes.push(`${c.id}: wrongly flagged missing ${t}`); }
    duplicates += questions.length - new Set(questions.map((q) => q.question)).size;
  });

  const pct = (a: number, b: number) => `${a}/${b} (${b ? Math.round((100 * a) / b) : 0}%)`;
  const report = [
    `Mode: ${[...new Set(reviews.map((r) => r.mode))].join(", ")}. Requests: ${CASES.length}.`,
    `Recall, explicit points found: ${pct(found, expected)}`,
    `Precision, findings that match a labelled point: ${pct(found, found + falsePositives)}`,
    `Decision correct, of points found: ${pct(rightDecision, found)}`,
    `False positives: ${falsePositives}. False negatives: ${expected - found}`,
    `Quotes that are real: ${pct(validQuotes, quotes)}. Findings rejected for a bad quote: ${rejected}`,
    `Missing decisions flagged: ${pct(gapsFound, gapsExpected)}. Wrongly flagged: ${falseGaps}`,
    `Duplicate questions: ${duplicates}`,
    "", ...notes.map((n) => `- ${n}`),
  ].join("\n");
  writeFileSync("evals/last-run.txt", report + "\n");
  if (process.env.EVAL_SHOW !== "0") console.log(report);
}, 280_000);
