"use client";

import { PRIORITY_LABELS } from "@/lib/messages";
import { readiness } from "@/lib/readiness";
import { openDecisions } from "@/lib/review";
import { SCORE_BANDS, scoreScope } from "@/lib/score";
import type { Finding, Impact, Project } from "@/lib/types";
import type { Update } from "./client-tab";
import { STATUS, STATUSES } from "./findings";
import { CardHeader } from "./ui";

const SEVERITY: Record<Impact, string> = { high: "bg-risk-mark text-risk", medium: "bg-unclear-mark text-ink", low: "bg-desk text-soft" };
const MAX_GAPS = 5;

function Readiness({ project, onGo }: { project: Project; onGo: (tab: "brief" | "client" | "estimate") => void }) {
  const { label, settled, total, pending, blockers, unconfirmed, next } = readiness(project);
  const numbers = [[`${settled} of ${total}`, "points settled"], [pending, "still open"], [blockers, "critical"], [unconfirmed, "suggestions to check"]];
  return (
    <section aria-labelledby="ready-heading" className="card">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="max-w-2xl">
          <h2 id="ready-heading" className="text-lg font-semibold">Ready to quote?</h2>
          <p className="text-sm text-soft">Your progress since the client's message. It changes as you settle points below.</p>
        </div>
        <p data-testid="readiness" className={`rounded-lg px-3 py-1.5 font-semibold ${blockers ? "bg-risk-mark text-risk" : label === "Ready to quote" ? "bg-confirmed-mark text-confirmed" : "bg-unclear-mark text-ink"}`}>{label}</p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {numbers.map(([n, text]) => <div key={text} className="flex flex-col-reverse justify-end"><dt className="text-sm text-soft">{text}</dt><dd className="text-2xl font-semibold">{n}</dd></div>)}
      </dl>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="min-w-0 flex-1 basis-72"><strong>Next:</strong> {next.text}</p>
        <button type="button" className="btn btn-primary" onClick={() => onGo(next.tab)}>{next.button}</button>
      </div>
    </section>
  );
}

function Settled({ finding, checked, onChange }: { finding: Finding; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" className="size-4 accent-pen" aria-label={`Settled: ${finding.title}`} checked={checked} onChange={onChange} />
      Settled
    </label>
  );
}

export function Overview({ project, update, onShow, onGo }: { project: Project; update: Update; onShow: (id: string) => void; onGo: (tab: "brief" | "client" | "estimate") => void }) {
  const { findings } = project.review;
  const { settled } = project.draft;
  const toggle = (key: string) => update((p) => ({ ...p, draft: { ...p.draft, settled: p.draft.settled.includes(key) ? p.draft.settled.filter((k) => k !== key) : [...p.draft.settled, key] } }));
  const { score, label, deductions, nothingAgreed } = scoreScope(findings);
  const decisions = openDecisions(findings);
  const gaps = decisions.slice(0, MAX_GAPS);
  const smaller = decisions.slice(MAX_GAPS);
  const excluded = findings.filter((f) => f.decision === "excluded");

  return (
    <>
      <section aria-labelledby="score-heading" className="card grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 id="score-heading" className="text-lg font-semibold">Scope clarity</h2>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
            <span data-testid="score" className="font-serif text-6xl leading-none">{score}</span>
            <span className="text-soft">out of 100</span>
            <strong>{label}</strong>
          </p>
          <div aria-hidden className="mt-4">
            <div className="relative h-3 rounded-sm bg-line">
              <div className={`h-full rounded-sm ${score >= 65 ? "bg-confirmed" : score >= 40 ? "bg-unclear" : "bg-risk"}`} style={{ width: `${score}%` }} />
              {SCORE_BANDS.filter((b) => b.min).map((b) => <span key={b.min} className="absolute top-0 h-full w-0.5 bg-paper" style={{ left: `${b.min}%` }} />)}
            </div>
          </div>
          <p className="mt-3 text-sm text-soft">This measures how clear the client’s message is. It does not predict whether the project will succeed.</p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium">How this score was worked out</summary>
            <p className="mt-2">It starts at 100. Each open decision takes points off once, more for missing and high-impact ones.</p>
            <ul className="mt-2 space-y-1">
              {deductions.map((d) => <li key={d.finding.id} className="flex justify-between gap-4"><span>{d.finding.title} ({STATUS[d.finding.status].label.toLowerCase()}, {d.finding.impact} impact)</span><span>−{d.points}</span></li>)}
            </ul>
            {nothingAgreed && <p className="mt-2">Nothing in the request is confirmed, so the score cannot go above 39.</p>}
            {excluded.length > 0 && <p className="mt-2">No points were lost for things the client ruled out: {excluded.map((f) => f.title).join(", ")}.</p>}
          </details>
        </div>
        <dl className="grid content-start gap-4 border-line lg:border-l lg:pl-6">
          {STATUSES.map((s) => (
            <div key={s} className="flex items-baseline gap-3">
              <dd className={`min-w-10 text-3xl font-semibold ${STATUS[s].text}`}>{findings.filter((f) => f.status === s).length}</dd>
              <dt><span className="font-medium">{STATUS[s].label}</span> <span className="block text-sm text-soft">{STATUS[s].hint}</span></dt>
            </div>
          ))}
        </dl>
      </section>

      <Readiness project={project} onGo={onGo} />

      <section aria-labelledby="gaps-heading" className="card">
        <CardHeader id="gaps-heading" title="Settle these before you quote" note="The open decisions with the biggest effect on price, date or scope come first. Tick one when the client has answered it." />
        {!gaps.length && <p className="mt-4">No open decisions were found. Read the brief once more before you share it.</p>}
        <ol className="mt-5 divide-y divide-line">
          {gaps.map(([f, ...related], i) => (
            <li key={f.id} className="py-5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
                  <span>{i + 1}. {f.title}</span>
                  <span className={`rounded-sm px-2 py-0.5 text-sm font-medium ${SEVERITY[f.impact]}`}>{PRIORITY_LABELS[f.impact]}</span>
                </h3>
                <Settled finding={f} checked={settled.includes(f.decisionKey)} onChange={() => toggle(f.decisionKey)} />
              </div>
              {!settled.includes(f.decisionKey) && <dl className="mt-2 grid gap-x-6 gap-y-2 text-[0.95rem] md:grid-cols-[9rem_1fr]">
                <dt className="text-soft">What we saw</dt>
                <dd>
                  {f.detail}{" "}
                  {f.evidenceQuote && <button type="button" className="link min-h-0" aria-label={`See the client's words: ${f.title}`} onClick={() => onShow(f.id)}>See the client’s words</button>}
                </dd>
                <dt className="text-soft">Why it matters</dt>
                <dd>{f.whyItMatters}</dd>
                <dt className="text-soft">Possible risk</dt>
                <dd>{f.ifUnresolved}</dd>
                <dt className="text-soft">Ask</dt>
                <dd className="font-medium">{f.question}</dd>
              </dl>}
              {related.length > 0 && <p className="mt-2 text-sm text-soft">Same decision: {related.map((r) => r.title).join(", ")}</p>}
            </li>
          ))}
        </ol>
        {smaller.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="font-semibold">Smaller open points</h3>
            <ul className="mt-2 divide-y divide-line">
              {smaller.map(([f]) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                  <p className="min-w-0 flex-1 basis-64"><span className="font-medium">{f.title}.</span> <span className="text-soft">{f.question}</span></p>
                  <Settled finding={f} checked={settled.includes(f.decisionKey)} onChange={() => toggle(f.decisionKey)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
