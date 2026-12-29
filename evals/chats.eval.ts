import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { basicScan } from "@/lib/basic-scan";
import { clientText, parseConversation } from "@/lib/conversation";
import { buildReview } from "@/lib/review";
import { AnalyzeResponseSchema, type Review } from "@/lib/types";
import { CHATS } from "./chats";

// npm run eval -- -t conversations                       the basic scan
// EVAL_URL=https://... npm run eval -- -t conversations   real AI on a deployment, one chat every 40 seconds
const url = process.env.EVAL_URL;
const only = process.env.EVAL_ONLY?.split(",");

it("conversations", async () => {
  let points = 0, right = 0, changes = 0, shown = 0, wrong = 0, basic = 0;
  const notes: string[] = [];
  for (const c of CHATS.filter((x) => !only || only.includes(x.id))) {
    const { text, messages: found } = parseConversation(c.text)!;
    const messages = found.map((m) => ({ ...m, byClient: m.from !== c.me }));
    let review: Review;
    if (url) {
      const res = await fetch(`${url}/api/analyze`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ requestText: text, messages }) });
      if (!res.ok) { notes.push(`${c.id}: HTTP ${res.status}`); points += c.points.length; continue; }
      review = AnalyzeResponseSchema.parse(await res.json()).review;
      if (review.mode === "basic") basic++;
      await new Promise((r) => setTimeout(r, 40_000));
    } else review = buildReview(basicScan(clientText(text, messages)), text, "basic", messages);

    for (const p of c.points) {
      points++;
      const f = review.findings.find((x) => p.match.test(x.title) && x.decision === p.decision) ?? review.findings.find((x) => x.status !== "missing" && (p.match.test(x.title) || p.match.test(x.evidenceQuote ?? "")));
      if (f?.decision === p.decision) right++;
      else notes.push(`${c.id}: ${p.match} is ${f ? `${f.decision} (${f.title}: ${f.evidenceQuote})` : "not found"}, expected ${p.decision}`);
      if (!p.replaced) continue;
      changes++;
      if (f?.replaces?.some((r) => p.replaced!.test(r.quote))) shown++;
      else notes.push(`${c.id}: ${p.match} does not show what it replaced`);
    }
    for (const a of c.absent ?? []) for (const f of review.findings) if (f.decision === "required" && a.test(f.title)) { wrong++; notes.push(`${c.id}: ${f.title} was confirmed: ${f.evidenceQuote}`); }
    if (process.env.EVAL_FULL) notes.push(`${c.id} all: ${review.findings.filter((f) => f.status !== "missing").map((f) => `${f.title}=${f.decision}${f.replaces ? `<${f.replaces.map((r) => r.quote).join("|")}>` : ""}`).join("; ")} || left out: ${review.needsReview.join(", ")}`);
  }
  const report = [`Points right after the last message: ${right}/${points}`, `Changes that show the replaced words: ${shown}/${changes}`, `Freelancer's ideas or orders confirmed: ${wrong}`, `Answered by the basic scan: ${basic}`, ...notes.map((n) => `- ${n}`)].join("\n");
  writeFileSync("evals/last-chats.txt", report + "\n");
  console.log(report);
}, 1_200_000);
