"use client";

import { briefText, checklistText, questionsText, sectionText } from "@/lib/export";
import type { BriefSection, ChecklistItem, ClientQuestion, Finding } from "@/lib/types";
import { CopyButton } from "./copy-button";

const PRIORITY = { high: "High priority", medium: "Medium priority", low: "Low priority" };

export function BriefEditor({ brief, findings, onChange }: { brief: BriefSection[]; findings: Finding[]; onChange: (b: BriefSection[]) => void }) {
  const edit = (key: string, index: number, value: string) =>
    onChange(brief.map((s) => s.key !== key ? s : { ...s, fields: s.fields.map((f, i) => (i === index ? { ...f, value, edited: true } : f)) }));
  const titles = (ids: string[]) => findings.filter((f) => ids.includes(f.id)).map((f) => f.title).join(", ");

  return (
    <section aria-labelledby="brief-heading" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="brief-heading" className="text-lg font-semibold">Draft brief</h2>
          <p className="text-sm text-soft">Built from confirmed points only. Every line can be edited.</p>
        </div>
        <CopyButton label="Copy brief" text={briefText(brief)} />
      </div>
      <div className="mt-5 divide-y divide-line">
        {brief.map((section) => (
          <div key={section.key} className="grid gap-2 py-4 md:grid-cols-[12rem_1fr] md:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-start md:justify-start">
              <h3 className="font-medium">{section.label}</h3>
              <CopyButton label={`Copy ${section.label.toLowerCase()}`} text={sectionText(section)} />
            </div>
            <div className="space-y-3">
              {section.fields.map((field, i) => {
                const open = field.state === "to_confirm" && !field.edited;
                const sources = titles(field.sourceFindingIds);
                return (
                  <div key={i}>
                    <textarea
                      className={`field ${open ? "border-dashed italic" : ""}`}
                      rows={Math.max(1, Math.ceil(field.value.length / 80))}
                      aria-label={`${section.label}, line ${i + 1}`}
                      value={field.value}
                      onChange={(e) => edit(section.key, i, e.target.value)}
                    />
                    <p className="text-sm text-soft">
                      {field.edited ? "Edited by you" : open ? "Not settled in the request" : "Confirmed in the request"}
                      {sources && `. ${open ? "Open points" : "Source"}: ${sources}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ChecklistEditor({ items, onChange }: { items: ChecklistItem[]; onChange: (i: ChecklistItem[]) => void }) {
  const update = (id: string, change: Partial<ChecklistItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));
  return (
    <section aria-labelledby="checklist-heading" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="checklist-heading" className="text-lg font-semibold">Deliverables checklist</h2>
          <p className="text-sm text-soft">Only items the client asked for. Nothing is ticked for you.</p>
        </div>
        <CopyButton label="Copy checklist" text={checklistText(items)} />
      </div>
      {!items.length && <p className="mt-4">No confirmed deliverables yet. Send the questions below first.</p>}
      <ul className="mt-4 space-y-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3">
            <input type="checkbox" className="size-5 shrink-0 accent-pen" aria-label={`Done: ${item.text}`} checked={item.checked} onChange={(e) => update(item.id, { checked: e.target.checked })} />
            <input type="text" className="field" aria-label="Checklist item" value={item.text} onChange={(e) => update(item.id, { text: e.target.value })} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ClientQuestions({ questions, onChange }: { questions: ClientQuestion[]; onChange: (q: ClientQuestion[]) => void }) {
  return (
    <section aria-labelledby="questions-heading" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="questions-heading" className="text-lg font-semibold">Questions for the client</h2>
          <p className="text-sm text-soft">Most consequential first. BriefReady never sends anything for you.</p>
        </div>
        <CopyButton label="Copy all questions" text={questionsText(questions)} />
      </div>
      {!questions.length && <p className="mt-4">No open questions.</p>}
      <ol className="mt-4 space-y-5">
        {questions.map((q, n) => (
          <li key={q.id}>
            <p className="text-sm text-soft"><span className="font-medium text-ink">{n + 1}. {PRIORITY[q.priority]}</span></p>
            <textarea
              className="field mt-1"
              rows={Math.max(1, Math.ceil(q.question.length / 80))}
              aria-label={`Question ${n + 1}`}
              value={q.question}
              onChange={(e) => onChange(questions.map((x) => (x.id === q.id ? { ...x, question: e.target.value } : x)))}
            />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-soft">Why ask: {q.reason}</p>
              <CopyButton label="Copy question" text={q.question} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
