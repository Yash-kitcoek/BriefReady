"use client";

import { calculateEstimate, excludedFromEstimate, money } from "@/lib/estimate";
import { estimateText } from "@/lib/export";
import { DECISION_LABELS, type Estimate, type Project } from "@/lib/types";
import type { Update } from "./client-tab";
import { CopyButton } from "./copy-button";
import { CardHeader } from "./ui";

export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "AUD", "CAD"];

export function NumberField({ label, value, onChange, hideLabel, disabled }: { label: string; value: number; onChange: (n: number) => void; hideLabel?: boolean; disabled?: boolean }) {
  return (
    <label className="block text-sm">
      <span className={hideLabel ? "sr-only" : "font-medium"}>{label}</span>
      <input type="number" min={0} step="any" inputMode="decimal" className="field mt-1 text-base" placeholder="0" disabled={disabled} value={value || ""} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
    </label>
  );
}

export function EstimateTab({ project, update }: { project: Project; update: Update }) {
  const { estimate } = project;
  const items = project.draft.checklist.filter((i) => i.text.trim());
  const totals = calculateEstimate(items, estimate);
  const excluded = excludedFromEstimate(project.review.findings);
  const set = (change: Partial<Estimate>) => update((p) => ({ ...p, estimate: { ...p.estimate, ...change } }));
  const amount = (n: number) => money(n, estimate.currency);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
      <section aria-labelledby="hours-heading" className="card">
        <CardHeader id="hours-heading" title="Hours for confirmed work" note="These are your numbers. BriefReady does not guess effort." />
        {!items.length && <p className="mt-4">No confirmed deliverables to estimate yet.</p>}
        <ul className="mt-4 divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="grid grid-cols-[1fr_6rem] items-center gap-3 py-2 sm:grid-cols-[1fr_6rem_8rem]">
              <span className="wrap-break-word">{i.text}</span>
              <NumberField label={`Hours for ${i.text}`} hideLabel value={estimate.hours[i.id] ?? 0} onChange={(n) => set({ hours: { ...estimate.hours, [i.id]: n } })} />
              <span className="hidden text-right text-soft sm:block">{amount((estimate.hours[i.id] ?? 0) * estimate.rate)}</span>
            </li>
          ))}
        </ul>
        {excluded.length > 0 && (
          <>
            <h3 className="mt-6 font-medium">Not in this estimate</h3>
            <p className="text-sm text-soft">Unsettled or ruled out, so it is not priced.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{excluded.map((f) => <li key={f.id}>{f.title} <span className="text-soft">({DECISION_LABELS[f.decision].toLowerCase()})</span></li>)}</ul>
          </>
        )}
      </section>
      <section aria-labelledby="estimate-heading" className="card lg:sticky lg:top-24">
        <CardHeader id="estimate-heading" title="Estimate" note="A working estimate, not a guaranteed price." />
        <div className="mt-4 grid grid-cols-2 gap-4">
          <label className="block text-sm">
            <span className="font-medium">Currency</span>
            <select className="btn mt-1 min-h-11 w-full" value={estimate.currency} onChange={(e) => set({ currency: e.target.value })}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <NumberField label="Hourly rate" value={estimate.rate} onChange={(rate) => set({ rate })} />
          <NumberField label="Buffer, %" value={estimate.bufferPercent} onChange={(bufferPercent) => set({ bufferPercent })} />
          <NumberField label="Expenses" value={estimate.expenses} onChange={(expenses) => set({ expenses })} />
        </div>
        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-y-2">
          <dt>Work, {totals.hours} h</dt><dd className="text-right">{amount(totals.work)}</dd>
          <dt>Buffer, {Number(totals.bufferHours.toFixed(2))} h</dt><dd className="text-right">{amount(totals.buffer)}</dd>
          <dt>Expenses</dt><dd className="text-right">{amount(estimate.expenses)}</dd>
          <dt className="border-t border-line pt-3 text-lg font-semibold">Total</dt>
          <dd data-testid="total" className="border-t border-line pt-3 text-right text-lg font-semibold">{amount(totals.total)}</dd>
        </dl>
        {totals.unestimated.length > 0 && items.length > 0 && <p className="mt-3 text-sm text-unclear">{totals.unestimated.length} of {items.length} items have no hours yet.</p>}
        <div className="mt-4"><CopyButton label="Copy estimate" text={estimateText(project)} /></div>
      </section>
    </div>
  );
}
