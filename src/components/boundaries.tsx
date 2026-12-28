"use client";

import { boundariesText } from "@/lib/export";
import { BOUNDARY_LABELS, type Boundary } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { CardHeader } from "./ui";

const HINT: Record<Boundary["kind"], string> = {
  assumption: "What you are taking as true when you price the work.",
  exclusion: "What is not part of this project.",
  dependency: "What you need from someone else before you can finish.",
};
const KINDS = Object.keys(BOUNDARY_LABELS) as Boundary["kind"][];

export function BoundariesEditor({ items, onChange }: { items: Boundary[]; onChange: (b: Boundary[]) => void }) {
  const update = (id: string, change: Partial<Boundary>) => onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));

  return (
    <section aria-labelledby="boundaries-heading" className="card">
      <CardHeader id="boundaries-heading" title="Assumptions, exclusions and dependencies" note="Suggestions are not the client's words. Confirm, edit or remove each one. Until then it is marked as not confirmed, also in what the client sees.">
        <CopyButton label="Copy list" text={boundariesText(items)} />
      </CardHeader>
      <div className="mt-5 divide-y divide-line">
        {KINDS.map((kind) => {
          const group = items.filter((i) => i.kind === kind);
          const label = BOUNDARY_LABELS[kind];
          return (
            <div key={kind} role="group" aria-label={label} className="grid gap-2 py-4 md:grid-cols-[12rem_1fr] md:gap-5">
              <div>
                <h3 className="font-medium">{label}</h3>
                <p className="text-sm text-soft">{HINT[kind]}</p>
              </div>
              <div>
                <ul className="space-y-4">
                  {group.map((b, n) => (
                    <li key={b.id} data-confirmed={b.confirmed}>
                      <textarea rows={1} className={`field field-sizing-content ${b.confirmed ? "" : "border-dashed italic"}`} aria-label={`${label}, line ${n + 1}`} value={b.text} onChange={(e) => update(b.id, { text: e.target.value })} />
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                        <p className="min-w-0 flex-1 basis-60 text-sm text-soft">
                          <strong className={b.confirmed ? "text-confirmed" : "text-unclear"}>{b.confirmed ? "✓ Confirmed." : "? Not confirmed."}</strong> {b.note}
                        </p>
                        <div className="flex gap-2">
                          <button type="button" className="btn" aria-label={`${b.confirmed ? "Undo" : "Confirm"}: ${b.text}`} disabled={!b.text.trim()} onClick={() => update(b.id, { confirmed: !b.confirmed })}>{b.confirmed ? "Undo" : "Confirm"}</button>
                          <button type="button" className="btn" aria-label={`Remove: ${b.text}`} onClick={() => onChange(items.filter((i) => i.id !== b.id))}>Remove</button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <button type="button" className={`btn ${group.length ? "mt-4" : ""}`} aria-label={`Add to ${label.toLowerCase()}`} onClick={() => onChange([...items, { id: crypto.randomUUID(), kind, text: "", confirmed: true, note: "Added by you.", findingId: null }])}>Add</button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
