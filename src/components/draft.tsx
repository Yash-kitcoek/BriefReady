"use client";

import { briefText, checklistText, sectionText } from "@/lib/export";
import type { BriefSection, ChecklistItem, Finding } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { CardHeader } from "./ui";

export function BriefEditor({ brief, findings, onChange }: { brief: BriefSection[]; findings: Finding[]; onChange: (b: BriefSection[]) => void }) {
  const edit = (key: string, index: number, value: string) =>
    onChange(brief.map((s) => s.key !== key ? s : { ...s, fields: s.fields.map((f, i) => (i === index ? { ...f, value, edited: true } : f)) }));
  const titles = (ids: string[]) => findings.filter((f) => ids.includes(f.id)).map((f) => f.title).join(", ");

  return (
    <section aria-labelledby="brief-heading" className="card">
      <CardHeader id="brief-heading" title="Draft brief" note="Built from confirmed points only. Every line can be edited. The client has not approved this draft.">
        <CopyButton label="Copy brief" text={briefText(brief)} />
      </CardHeader>
      <div className="mt-5 divide-y divide-line">
        {brief.map((section) => (
          <div key={section.key} className="grid gap-2 py-4 md:grid-cols-[12rem_1fr] md:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-start md:justify-start">
              <h3 className="font-medium">{section.label}</h3>
              <CopyButton label="Copy" name={`Copy ${section.label.toLowerCase()}`} text={sectionText(section)} />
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
      <CardHeader id="checklist-heading" title="Deliverables checklist" note="Only items the client asked for. The checks under each one are suggestions: edit them so you both agree when it is done.">
        <CopyButton label="Copy checklist" text={checklistText(items)} />
      </CardHeader>
      {!items.length && <p className="mt-4">No confirmed deliverables yet. Send the client your questions first.</p>}
      <ul className="mt-4 divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="py-4 first:pt-0">
            <div className="flex items-center gap-3">
              <input type="checkbox" className="size-5 shrink-0 accent-pen" aria-label={`Done: ${item.text}`} checked={item.checked} onChange={(e) => update(item.id, { checked: e.target.checked })} />
              <input type="text" className="field" aria-label="Checklist item" value={item.text} onChange={(e) => update(item.id, { text: e.target.value })} />
            </div>
            <div role="group" aria-label={`Done when: ${item.text}`} className="mt-3 pl-8">
              <p className="text-sm font-medium">Done when</p>
              <ul className="mt-1 space-y-2">
                {item.criteria.map((c, n) => (
                  <li key={n} className="flex items-start gap-2">
                    <textarea rows={1} className="field field-sizing-content" aria-label={`Check ${n + 1} for ${item.text}`} value={c} onChange={(e) => update(item.id, { criteria: item.criteria.map((x, i) => (i === n ? e.target.value : x)) })} />
                    <button type="button" className="btn" aria-label={`Remove check ${n + 1} for ${item.text}`} onClick={() => update(item.id, { criteria: item.criteria.filter((_, i) => i !== n) })}>Remove</button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn mt-2" aria-label={`Add a check for ${item.text}`} onClick={() => update(item.id, { criteria: [...item.criteria, ""] })}>Add a check</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
