"use client";

import { changeImpact, money } from "@/lib/estimate";
import { proposalText } from "@/lib/export";
import { agreedDate } from "@/lib/status";
import type { ChangeReview, Estimate, Project } from "@/lib/types";
import type { Update } from "./client-tab";
import { CopyButton } from "./copy-button";
import { NumberField } from "./estimate-tab";
import { CardHeader } from "./ui";

/** What the extra work adds. Every number comes from the freelancer. */
export function Impact({ project, review, onHours, update }: { project: Project; review: ChangeReview; onHours: (hours: ChangeReview["hours"]) => void; update: Update }) {
  const { estimate } = project;
  const { extra, days, hours, bufferHours, total, unestimated } = changeImpact(review, estimate);
  if (!extra.length) return null;
  const saved = review.resultVersion !== null;
  const set = (change: Partial<Estimate>) => update((p) => ({ ...p, estimate: { ...p.estimate, ...change } }));
  const date = agreedDate(project);
  const priced = hours > 0 && estimate.rate > 0;

  return (
    <section aria-labelledby="impact-heading" className="card">
      <CardHeader id="impact-heading" title="Effect on time and cost" note="Add your own hours. BriefReady does not guess effort, prices or dates." />
      <div className="mt-4 grid items-start gap-x-10 gap-y-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <ul className="divide-y divide-line">
            {extra.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_6rem] items-center gap-3 py-2 sm:grid-cols-[1fr_6rem_8rem]">
                <span className="wrap-break-word">{c.requirement}</span>
                <NumberField label={`Extra hours for ${c.requirement}`} hideLabel disabled={saved} value={review.hours[c.id] ?? 0} onChange={(n) => onHours({ ...review.hours, [c.id]: n })} />
                <span className="hidden text-right text-soft sm:block">{money((review.hours[c.id] ?? 0) * estimate.rate, estimate.currency)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField label={`Your hourly rate, ${estimate.currency}`} value={estimate.rate} onChange={(rate) => set({ rate })} />
            <NumberField label="Hours you work per day" value={estimate.hoursPerDay} onChange={(hoursPerDay) => set({ hoursPerDay })} />
          </div>
          <p className="mt-2 text-sm text-soft">The rate, currency and buffer ({estimate.bufferPercent}%) are shared with your estimate.</p>
        </div>
        <div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
            <dt>Scope</dt><dd className="text-right">{extra.length} extra {extra.length === 1 ? "request" : "requests"}</dd>
            <dt>Extra effort</dt><dd className="text-right">{Number((hours + bufferHours).toFixed(2))} h</dd>
            <dt>Extra time</dt><dd data-testid="extra-days" className="text-right">{!hours ? "Add your hours" : days === null ? "Add hours per day" : `About ${days} working ${days === 1 ? "day" : "days"}`}</dd>
            {date && <><dt>Agreed date</dt><dd className="text-right">{date}</dd></>}
            <dt>Extra cost</dt><dd data-testid="extra-cost" className="text-right font-semibold">{!hours ? "Add your hours" : !estimate.rate ? "Add your hourly rate" : money(total, estimate.currency)}</dd>
            <dt>Approval</dt><dd className={`text-right font-medium ${saved ? "text-confirmed" : "text-unclear"}`}>{saved ? `✓ Saved as version ${review.resultVersion}` : "? Pending"}</dd>
          </dl>
          {date && days ? <p className="mt-3 text-sm">The agreed date does not move by itself. Check that {days} more working {days === 1 ? "day" : "days"} still fit before {date}.</p> : null}
          {hours > 0 && unestimated.length > 0 && <p className="mt-3 text-sm text-unclear">{unestimated.length} of {extra.length} requests have no hours yet.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <CopyButton label="Copy change proposal" text={proposalText(project, review)} disabled={!priced} />
            {!priced && <p className="text-sm text-soft">Add hours and a rate first.</p>}
          </div>
          {priced && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium">Read the proposal</summary>
              <p className="mt-2 rounded-lg bg-desk p-4 whitespace-pre-wrap wrap-break-word">{proposalText(project, review)}</p>
            </details>
          )}
        </div>
      </div>
    </section>
  );
}
