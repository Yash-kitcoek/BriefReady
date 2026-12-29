"use client";

import { useState } from "react";
import { correctFinding, rejectFinding, undoCorrection, type Corrected, type Correction } from "@/lib/correct";
import { messageAt, messageName } from "@/lib/conversation";
import { segment } from "@/lib/evidence";
import { MARK, rangesOf, TONE_ORDER } from "@/lib/highlight";
import { REQUIREMENT_TYPES, typeOf, type RequirementType } from "@/lib/topics";
import { CATEGORY_LABELS, DECISION_LABELS, type Finding, type Message, type Project, type Status } from "@/lib/types";
import type { Update } from "./client-tab";
import { CorrectForm } from "./correct-form";
import { toast } from "./ui";

export const STATUS: Record<Status, { label: string; icon: string; short: string; text: string; bar: string }> = {
  confirmed: { label: "Confirmed", icon: "✓", short: "Clear requirements", text: "text-confirmed", bar: "border-l-confirmed" },
  unclear: { label: "Unclear", icon: "?", short: "Needs clarification", text: "text-unclear", bar: "border-l-unclear" },
  missing: { label: "Missing", icon: "–", short: "Not mentioned", text: "text-risk", bar: "border-l-risk" },
};
export const STATUSES = Object.keys(STATUS) as Status[];

export function Evidence({ project, update, activeId, onSelect }: { project: Project; update: Update; activeId: string | null; onSelect: (id: string) => void }) {
  const { originalRequest: text, messages, review: { findings, rejected = [] } } = project;
  const active = findings.find((f) => f.id === activeId) ?? findings[0];
  const [editing, setEditing] = useState<string | null>(null); // A finding's id, or "new".

  /** Asks before the user's own words are dropped. Returns false if they said no. */
  function apply({ project: next, lost }: Corrected) {
    if (lost.length && !confirm(`This also removes what you wrote or ticked for it:\n\n${lost.map((l) => `• ${l}`).join("\n")}\n\nContinue?`)) return false;
    update((p) => ({ ...p, review: next.review, draft: next.draft }));
    toast("Saved. The score, brief, checklist and questions are up to date.");
    return true;
  }
  function save(id: string | null, c: Correction) {
    const result = correctFinding(project, id, c);
    if (typeof result === "string") return result;
    if (apply(result)) { setEditing(null); onSelect(id ?? result.project.review.findings.at(-1)!.id); }
    return null;
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
      <section aria-labelledby="original-heading" className="card lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="original-heading" className="text-lg font-semibold">Original request</h2>
          <p className="text-sm text-soft"><mark className="bg-confirmed-mark px-1 text-ink">Confirmed</mark> <mark className="bg-unclear-mark px-1 text-ink">Unclear</mark>{findings.some((f) => f.replaces) && <> <mark className={`${MARK.replaced} px-1 text-ink`}>Replaced later</mark></>}</p>
        </div>
        <Highlighted text={text} messages={messages} findings={findings} activeId={active?.id ?? null} onSelect={onSelect} />
        {active && editing !== active.id && (
          <>
            <Detail finding={active} messages={messages} />
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className="btn" onClick={() => setEditing(active.id)}>Correct this</button>
              <button type="button" className="btn" onClick={() => apply(rejectFinding(project, active.id))}>Take it out</button>
              {active.was && <button type="button" className="btn" onClick={() => apply(undoCorrection(project, active.id))}>Undo my correction</button>}
            </div>
          </>
        )}
        {active && editing === active.id && <CorrectForm key={active.id} project={project} finding={active} onSave={(c) => save(active.id, c)} onCancel={() => setEditing(null)} />}
      </section>
      <div className="space-y-5">
        <section aria-labelledby="missed-heading" className="card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 id="missed-heading" className="text-lg font-semibold">Is something wrong or missing?</h2><p className="text-sm text-soft">You have the last word. Correct a finding, or add one.</p></div>
            {editing !== "new" && <button type="button" className="btn" onClick={() => setEditing("new")}>Add a missed point</button>}
          </div>
          {editing === "new" && <CorrectForm project={project} finding={null} onSave={(c) => save(null, c)} onCancel={() => setEditing(null)} />}
          {rejected.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <h3 className="text-sm font-semibold">Taken out by you</h3>
              <ul className="mt-1 divide-y divide-line">{rejected.map((f) => <li key={f.id} className="flex items-center justify-between gap-3 py-1.5"><span className="text-soft line-through">{f.title}</span><button type="button" className="btn" aria-label={`Bring back ${f.title}`} onClick={() => apply(undoCorrection(project, f.id))}>Bring back</button></li>)}</ul>
            </div>
          )}
        </section>
        <FindingList findings={findings} messages={messages} activeId={active?.id ?? null} onSelect={(id) => { setEditing(null); onSelect(id); }} />
      </div>
    </div>
  );
}

function Highlighted({ text, messages, findings, activeId, onSelect }: { text: string; messages: Message[]; findings: Finding[]; activeId: string | null; onSelect: (id: string) => void }) {
  const ranges = rangesOf(findings, text);
  if (!messages.length) return <Marked text={text} ranges={ranges} activeId={activeId} onSelect={onSelect} scrollTarget />;
  const current = findings.find((f) => f.id === activeId)?.offsets.at(-1);
  return (
    <ol className="mt-4 space-y-4">
      {messages.map((m, i) => (
        <li key={m.start} className={`rounded-xl border border-line p-3 ${m.byClient ? "" : "bg-desk text-soft"}`}>
          <p className="text-sm text-soft"><strong className="text-ink">{i + 1}. {m.from}</strong>{m.at && `, ${m.at}`}{!m.byClient && ". Yours, so not used as evidence."}</p>
          <Marked
            text={text.slice(m.start, m.end)}
            ranges={m.byClient ? ranges.filter((r) => r.start >= m.start && r.end <= m.end).map((r) => ({ ...r, start: r.start - m.start, end: r.end - m.start })) : []}
            activeId={activeId} onSelect={onSelect} scrollTarget={current !== undefined && messageAt(messages, current) === i}
          />
        </li>
      ))}
    </ol>
  );
}

function Marked({ text, ranges, activeId, onSelect, scrollTarget }: { text: string; ranges: ReturnType<typeof rangesOf>; activeId: string | null; onSelect: (id: string) => void; scrollTarget?: boolean }) {
  const segments = segment(text, ranges, TONE_ORDER);
  const firstActive = segments.findIndex((s) => activeId && s.ids.includes(activeId));
  return (
    <p className="mt-1 text-lg leading-loose whitespace-pre-wrap wrap-break-word">
      {segments.map((s, i) => {
        if (!s.tone) return s.text;
        const active = !!activeId && s.ids.includes(activeId);
        // Several findings can share these words: each click moves to the next one.
        const select = () => onSelect(s.ids[(s.ids.indexOf(activeId ?? "") + 1) % s.ids.length]);
        return (
          <mark
            key={i}
            id={scrollTarget && i === firstActive ? "active-evidence" : undefined}
            data-active={active || undefined}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            onClick={select}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(); } }}
            className={`${MARK[s.tone]} cursor-pointer rounded-xs text-ink underline-offset-4 ${s.tone === "replaced" ? (active ? "bg-tint" : "") : `decoration-2 hover:underline ${active ? "underline decoration-pen decoration-3" : ""}`}`}
          >
            {s.text}
          </mark>
        );
      })}
    </p>
  );
}

function Detail({ finding: f, messages }: { finding: Finding; messages: Message[] }) {
  const style = STATUS[f.status];
  const source = (offset: number) => messages.length > 0 && <span className="block text-sm text-soft">From {messageName(messages, messageAt(messages, offset))}</span>;
  return (
    <div id="finding-detail" aria-live="polite" className="mt-6 border-t border-line pt-5">
      <p className="text-sm text-soft">
        <span className={`font-medium ${style.text}`}>{DECISION_LABELS[f.decision]}</span>, {REQUIREMENT_TYPES[typeOf(f.topic)].toLowerCase()}, {CATEGORY_LABELS[f.category].toLowerCase()}
        {f.status !== "confirmed" && `, ${f.impact} impact`}
      </p>
      <h3 className="mt-0.5 text-xl font-semibold">{f.title}</h3>
      <p className="mt-2 leading-relaxed">{f.detail}</p>
      {f.was && <p className="mt-1 text-sm text-soft">The analysis said: {f.was.title}, {DECISION_LABELS[f.was.decision].toLowerCase()}.</p>}
      {f.caution && <p className="mt-1 text-unclear">{f.caution}</p>}
      <dl className="mt-4 grid gap-x-5 gap-y-2.5 sm:grid-cols-[8.5rem_1fr]">
        <dt className="text-soft">Client’s words</dt>
        <dd>
          {f.evidenceQuote ? <span className="whitespace-pre-wrap wrap-break-word">“{f.evidenceQuote}”</span> : f.status === "missing" ? "None. The request does not answer this." : "None. You added this, and the brief says so."}
          {f.conflictQuote && <span className="mt-1 block whitespace-pre-wrap wrap-break-word">but also: “{f.conflictQuote}”</span>}
          {f.offsets.length > 0 && source(f.offsets.at(-1)!)}
          {f.offsets.length > 1 && <span className="mt-1 block text-sm text-soft">These words appear {f.offsets.length} times. All are highlighted, so check which one applies.</span>}
        </dd>
        {f.replaces && <><dt className="text-soft">Replaced</dt><dd className="space-y-1.5">{f.replaces.map((r) => <span key={r.offset} className="block"><s className="whitespace-pre-wrap wrap-break-word">“{r.quote}”</s>{source(r.offset)}</span>)}</dd></>}
        {f.whyItMatters && <><dt className="text-soft">Why it matters</dt><dd>{f.whyItMatters}</dd></>}
        {f.ifUnresolved && <><dt className="text-soft">Possible risk</dt><dd>{f.ifUnresolved}</dd></>}
        {f.question && <><dt className="text-soft">Ask</dt><dd className="font-medium">{f.question}</dd></>}
      </dl>
    </div>
  );
}

function FindingList({ findings, messages, activeId, onSelect }: { findings: Finding[]; messages: Message[]; activeId: string | null; onSelect: (id: string) => void }) {
  const [status, setStatus] = useState<Status | "all">("all");
  const [type, setType] = useState<RequirementType | "all">("all");

  return (
    <section aria-labelledby="findings-heading" className="card">
      <h2 id="findings-heading" className="text-lg font-semibold">Findings</h2>
      <p className="text-sm text-soft">Pick one to see it in the request.</p>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <label className="font-medium">
          Status
          <select className="btn mt-1 w-full" value={status} onChange={(e) => setStatus(e.target.value as Status | "all")}>
            <option value="all">All ({findings.length})</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s].label} ({findings.filter((f) => f.status === s).length})</option>)}
          </select>
        </label>
        <label className="font-medium">
          Type
          <select className="btn mt-1 w-full" value={type} onChange={(e) => setType(e.target.value as RequirementType | "all")}>
            <option value="all">All</option>
            {(Object.keys(REQUIREMENT_TYPES) as RequirementType[]).map((t) => <option key={t} value={t}>{REQUIREMENT_TYPES[t]} ({findings.filter((f) => typeOf(f.topic) === t).length})</option>)}
          </select>
        </label>
      </div>

      {STATUSES.filter((s) => status === "all" || s === status).map((s) => {
        const items = findings.filter((f) => f.status === s && (type === "all" || typeOf(f.topic) === type));
        return (
          <div key={s} className="mt-5">
            <h3 className={`font-semibold ${STATUS[s].text}`}><span aria-hidden>{STATUS[s].icon}</span> {STATUS[s].label} ({items.length})</h3>
            {!items.length && <p className="mt-2 text-sm">No items in this section.</p>}
            <ul className="mt-2 space-y-1.5">
              {items.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    aria-pressed={activeId === f.id}
                    onClick={() => onSelect(f.id)}
                    className={`flex min-h-11 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 rounded-lg border border-l-4 px-3 py-2 text-left transition-colors ${STATUS[s].bar} ${activeId === f.id ? "border-pen bg-tint" : "border-line hover:bg-tint"}`}
                  >
                    <span className="font-medium">{f.title}</span>
                    <span className="text-sm text-soft">{REQUIREMENT_TYPES[typeOf(f.topic)]} · {DECISION_LABELS[f.decision]}{messages.length > 0 && f.offsets.length > 0 && ` · Message ${messageAt(messages, f.offsets.at(-1)!) + 1}`}{f.replaces && ", changed"}{f.added ? " · Added by you" : f.was && " · Corrected by you"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
