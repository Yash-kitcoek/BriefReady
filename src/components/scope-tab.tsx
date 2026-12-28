"use client";

import { useState } from "react";
import { CLASSIFICATION_LABELS, firstScope, nextBaseline } from "@/lib/compare";
import { errorMessage } from "@/lib/errors";
import { scopeText } from "@/lib/export";
import { seal } from "@/lib/fingerprint";
import { segment } from "@/lib/evidence";
import { MARK } from "@/lib/highlight";
import { changeMessage } from "@/lib/messages";
import { EXAMPLE_CHANGE } from "@/lib/project";
import { waitingChanges } from "@/lib/status";
import { CompareResponseSchema, MAX_LENGTH, type Baseline, type Change, type ChangeReview, type Classification, type Project, type ScopeItem } from "@/lib/types";
import type { Update } from "./client-tab";
import { CopyButton } from "./copy-button";
import { Impact } from "./impact";
import { CardHeader, ErrorNotice, toast, Working } from "./ui";

const KIND_LABELS: Record<ScopeItem["kind"], string> = { included: "Included", excluded: "Not included", undecided: "Undecided" };
const KINDS = Object.keys(KIND_LABELS) as ScopeItem["kind"][];
const CLASSIFICATIONS = Object.keys(CLASSIFICATION_LABELS) as Classification[];
const CHANGE_STYLE: Record<Classification, string> = {
  new: "border-l-risk", modified: "border-l-unclear", removed: "border-l-unclear", uncertain: "border-l-pen", existing: "border-l-confirmed",
};
const TONES = ["existing", "uncertain", "removed", "modified", "new"];
const day = (iso: string) => new Date(iso).toLocaleDateString("en", { dateStyle: "medium" });

export function ScopeTab({ project, update }: { project: Project; update: Update }) {
  const current = project.baselines.at(-1);
  return current ? <CompareChanges project={project} current={current} update={update} /> : <FirstVersion project={project} update={update} />;
}

function FirstVersion({ project, update }: { project: Project; update: Update }) {
  const [items, setItems] = useState(() => firstScope(project));
  const change = (id: string, part: Partial<ScopeItem>) => setItems(items.map((i) => (i.id === id ? { ...i, ...part } : i)));
  const filled = items.filter((i) => i.title.trim());

  async function save() {
    const first = await seal([], { version: 1, createdAt: new Date().toISOString(), note: "First agreed scope", items: filled });
    update((p) => (p.baselines.length ? p : { ...p, baselines: [first] }));
    toast("Scope version 1 saved.");
  }

  return (
    <section aria-labelledby="scope-heading" className="card">
      <CardHeader id="scope-heading" title="Save the agreed scope" note="Check this list with the client, then save it. Version 1 cannot be changed afterwards, and new client messages are compared with it." />
      <ul className="mt-5 space-y-2">
        {items.map((item, n) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <input className="field" aria-label={`Scope item ${n + 1}`} maxLength={500} value={item.title} onChange={(e) => change(item.id, { title: e.target.value })} />
            <select className="btn" aria-label={`Status of scope item ${n + 1}`} value={item.kind} onChange={(e) => change(item.id, { kind: e.target.value as ScopeItem["kind"] })}>
              {KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
            </select>
            <button type="button" className="btn" aria-label={`Remove scope item ${n + 1}`} onClick={() => setItems(items.filter((i) => i.id !== item.id))}>Remove</button>
          </li>
        ))}
      </ul>
      {!items.length && <p className="mt-4">Nothing is confirmed yet. Add what you agreed with the client.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={items.length >= 100} onClick={() => setItems([...items, { id: crypto.randomUUID(), title: "", topic: "other", kind: "included" }])}>Add item</button>
        <button type="button" className="btn btn-primary" disabled={!filled.length} onClick={save}>Save as version 1</button>
      </div>
    </section>
  );
}

function ScopeList({ baseline }: { baseline: Baseline }) {
  return (
    <>
      {KINDS.map((kind) => {
        const items = baseline.items.filter((i) => i.kind === kind);
        return items.length > 0 && (
          <div key={kind} className="mt-4">
            <h3 className="text-sm font-medium text-soft">{KIND_LABELS[kind]}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5">{items.map((i) => <li key={i.id} className="wrap-break-word">{i.title}</li>)}</ul>
          </div>
        );
      })}
    </>
  );
}

function CompareChanges({ project, current, update }: { project: Project; current: Baseline; update: Update }) {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = project.changeReviews.at(-1);

  async function compare() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/compare", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, scope: current.items }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) return setError(errorMessage(response.status, data, "We couldn't compare this right now. Your text is still here."));
      const result = CompareResponseSchema.parse(data);
      const review: ChangeReview = { ...result, id: crypto.randomUUID(), createdAt: new Date().toISOString(), baselineVersion: current.version, message: message.trim(), reply: null, resultVersion: null, hours: {}, declined: false };
      update((p) => ({ ...p, changeReviews: [...p.changeReviews, review] }));
      setMessage("");
    } catch {
      setError("We couldn't reach BriefReady. Your text is still here, so please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="agreed-heading" className="card">
          <CardHeader id="agreed-heading" title={`Agreed scope, version ${current.version}`} note={`Saved ${day(current.createdAt)}. This version cannot be edited.`}>
            <CopyButton label="Copy for the client" text={scopeText(project.name, current)} />
          </CardHeader>
          <ScopeList baseline={current} />
        </section>
        <section aria-labelledby="new-message-heading" className="card">
          <CardHeader id="new-message-heading" title="New client message" note="Paste it here to see how it compares with the agreed scope." />
          <form onSubmit={(e) => { e.preventDefault(); compare(); }}>
            <textarea className="field mt-3 min-h-32 text-lg" aria-label="New client message" maxLength={MAX_LENGTH} disabled={loading} value={message} onChange={(e) => setMessage(e.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" disabled={!message.trim() || loading}>{loading ? "Comparing..." : "Compare with scope"}</button>
              {project.isExample && <button type="button" className="btn" disabled={loading} onClick={() => setMessage(EXAMPLE_CHANGE)}>Use the example message</button>}
            </div>
          </form>
          {loading && <Working>Comparing the message with version {current.version}...</Working>}
          {error && <ErrorNotice message={error} onRetry={compare} />}
        </section>
      </div>
      {latest && <Changes key={latest.id} project={project} review={latest} current={current} update={update} />}
      <History project={project} />
    </>
  );
}

function Changes({ project, review, current, update }: { project: Project; review: ChangeReview; current: Baseline; update: Update }) {
  const [approved, setApproved] = useState(false);
  const edit = (change: (r: ChangeReview) => ChangeReview) =>
    update((p) => ({ ...p, changeReviews: p.changeReviews.map((r) => (r.id === review.id ? change(r) : r)) }));
  const editChange = (id: string, part: Partial<Change>) => {
    setApproved(false);
    edit((r) => ({ ...r, changes: r.changes.map((c) => (c.id === id ? { ...c, ...part } : c)) }));
  };
  const saved = review.resultVersion !== null;
  const waiting = waitingChanges(project).length > 0;
  const accepted = review.changes.filter((c) => c.accepted);
  const reply = review.reply ?? changeMessage(review.changes);
  const ranges = review.changes.flatMap((c) => c.offsets.map((start) => ({ id: c.id, tone: c.classification, start, end: start + c.evidenceQuote.length })));

  async function saveVersion() {
    if (!confirm(`Save version ${current.version + 1} with ${accepted.length} agreed change${accepted.length > 1 ? "s" : ""}? Do this only after the client agrees.`)) return;
    const next = await seal(project.baselines, nextBaseline(current, review.changes, accepted.map((c) => `${CLASSIFICATION_LABELS[c.classification]}: ${c.requirement}`).join("; "), new Date().toISOString()));
    update((p) => (p.baselines.some((b) => b.version === next.version) ? p : { ...p, baselines: [...p.baselines, next], changeReviews: p.changeReviews.map((r) => (r.id === review.id ? { ...r, resultVersion: next.version } : r)) }));
    toast(`Scope version ${next.version} saved. Version ${current.version} is kept in the history.`);
  }

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section aria-labelledby="changes-heading" className="card">
          <CardHeader id="changes-heading" title="Detected changes" note={`Compared with version ${review.baselineVersion}. Correct any label you disagree with.`} />
          <p className="mt-4 border-l-4 border-line pl-4 text-lg leading-relaxed whitespace-pre-wrap wrap-break-word">
            {segment(review.message, ranges, TONES).map((s, i) => (s.tone ? <mark key={i} className={`${MARK[s.tone]} text-ink`}>{s.text}</mark> : s.text))}
          </p>
          {review.mode === "basic" && <p className="notice mt-4"><strong>Basic comparison, not AI.</strong> It matches known feature words, so it can miss requests. Read the message yourself too.</p>}
          {review.needsReview.length > 0 && <p className="notice mt-4"><strong>Left out.</strong> The quote is not in the message, or comes from a sentence that gives orders to an AI: {review.needsReview.join("; ")}.</p>}
          {!review.changes.length && <p className="mt-4">No requirements were found in this message.</p>}
          <ul className="mt-4 space-y-4">
            {review.changes.map((c) => (
              <li key={c.id} data-classification={c.classification} className={`rounded-md border border-l-4 border-line p-4 ${CHANGE_STYLE[c.classification]}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{c.requirement}</h3>
                  <select className="btn" aria-label={`Label for ${c.requirement}`} disabled={saved} value={c.classification} onChange={(e) => editChange(c.id, { classification: e.target.value as Classification, accepted: false })}>
                    {CLASSIFICATIONS.filter((k) => c.scopeItemId || k === "new" || k === "uncertain" || k === c.classification).map((k) => <option key={k} value={k}>{CLASSIFICATION_LABELS[k]}</option>)}
                  </select>
                </div>
                <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-[0.95rem] sm:grid-cols-[8rem_1fr]">
                  <dt className="text-soft">Original scope</dt><dd>{c.originalState}</dd>
                  <dt className="text-soft">Client’s words</dt><dd className="wrap-break-word">“{c.evidenceQuote}”</dd>
                  <dt className="text-soft">Difference</dt><dd>{c.why}</dd>
                  <dt className="text-soft">Possible impact</dt><dd>{c.potentialImpact}</dd>
                  <dt className="text-soft">Next step</dt><dd className="font-medium">{c.action}</dd>
                </dl>
                {(c.classification === "new" || c.classification === "modified" || c.classification === "removed") && (
                  <label className="mt-3 flex min-h-8 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4 accent-pen" disabled={saved} checked={c.accepted} onChange={(e) => editChange(c.id, { accepted: e.target.checked })} />
                    The client and I agreed this change
                  </label>
                )}
              </li>
            ))}
          </ul>
          {review.changes.length > 0 && (saved
            ? <p className="mt-4 text-sm">Agreed changes were saved as version {review.resultVersion}.</p>
            : (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" className="btn" disabled={!accepted.length} onClick={saveVersion}>Save as version {current.version + 1}</button>
              {waiting && <button type="button" className="btn" onClick={() => edit((r) => ({ ...r, declined: true, declinedAt: new Date().toISOString() }))}>Keep version {current.version} as it is</button>}
              {review.declined && <p className="text-sm">You kept version {current.version}. <button type="button" className="link min-h-0" onClick={() => edit((r) => ({ ...r, declined: false }))}>Undo</button></p>}
            </div>
          ))}
        </section>

        <section aria-labelledby="reply-heading" className="card lg:sticky lg:top-24">
          <CardHeader id="reply-heading" title="Reply to the client" note="Follows the labels until you edit it." />
          <textarea className="field mt-3 min-h-60" rows={12} aria-label="Reply to the client" value={reply} onChange={(e) => { setApproved(false); edit((r) => ({ ...r, reply: e.target.value })); }} />
          <label className="mt-3 flex min-h-8 cursor-pointer items-center gap-2">
            <input type="checkbox" className="size-4 accent-pen" checked={approved} onChange={(e) => setApproved(e.target.checked)} />
            I have read this reply and want to use it
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <CopyButton label="Copy reply" text={reply} disabled={!approved} />
            <button type="button" className="btn" disabled={review.reply === null} onClick={() => { setApproved(false); edit((r) => ({ ...r, reply: null })); }}>Restore original</button>
          </div>
        </section>
      </div>
      <Impact project={project} review={review} update={update} onHours={(hours) => edit((r) => ({ ...r, hours }))} />
    </>
  );
}

function History({ project }: { project: Project }) {
  const earlier = project.changeReviews.slice(0, -1).toReversed();
  return (
    <section aria-labelledby="history-heading" className="card">
      <CardHeader id="history-heading" title="Scope history" note="Every saved version, kept as it was." />
      <div className="mt-3 divide-y divide-line">
        {project.baselines.toReversed().map((b) => (
          <details key={b.version} className="py-3">
            <summary className="cursor-pointer"><span className="font-medium">Version {b.version}</span>, {day(b.createdAt)}. {b.note}</summary>
            <ScopeList baseline={b} />
          </details>
        ))}
        {earlier.map((r) => (
          <details key={r.id} className="py-3">
            <summary className="cursor-pointer"><span className="font-medium">Client message</span>, {day(r.createdAt)}, compared with version {r.baselineVersion}</summary>
            <p className="mt-2 whitespace-pre-wrap wrap-break-word">“{r.message}”</p>
            <ul className="mt-2 list-disc pl-5">{r.changes.map((c) => <li key={c.id}>{CLASSIFICATION_LABELS[c.classification]}: {c.requirement}</li>)}</ul>
          </details>
        ))}
      </div>
    </section>
  );
}
