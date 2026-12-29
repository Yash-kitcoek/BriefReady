"use client";

import { useEffect, useState } from "react";
import { clarificationMessage, confirmedTitles, PRIORITY_LABELS } from "@/lib/messages";
import { cancelShare, createLiveShare, createShare, isOpen, liveUrl, readResponseCode, sharedSections } from "@/lib/share";
import { SHARE_DAYS, type ClientQuestion, type Impact, type Project, type Share, type Tone } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { CardHeader, ErrorNotice, toast } from "./ui";

export type Update = (change: (p: Project) => Project) => void;

const PRIORITY_HINT: Record<Impact, string> = {
  high: "Affects price, date or what you build. Get an answer before you quote.",
  medium: "Likely to cause delays or rework if left open.",
  low: "Good to settle, but the project can start without it.",
};
const TONES: { key: Tone; label: string }[] = [{ key: "professional", label: "Professional" }, { key: "friendly", label: "Friendly" }, { key: "concise", label: "Concise" }];

export function ClientTab({ project, update }: { project: Project; update: Update }) {
  const { questions, tone, message } = project.draft;
  const text = message ?? clarificationMessage(tone, questions, confirmedTitles(project));
  const draft = (change: Partial<Project["draft"]>) => update((p) => ({ ...p, draft: { ...p.draft, ...change } }));
  const keepEdits = () => message !== null && !confirm("This replaces the message, including your edits. Continue?");

  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Questions questions={questions} onChange={(q) => draft({ questions: q })} edited={message !== null} />
        <section aria-labelledby="message-heading" className="card lg:sticky lg:top-24">
          <CardHeader id="message-heading" title="Message to the client" note="BriefReady never sends anything. Copy it into your own email or chat." />
          <fieldset className="mt-4">
            <legend className="text-sm font-medium">Tone</legend>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
              {TONES.map((t) => (
                <label key={t.key} className="flex min-h-8 cursor-pointer items-center gap-2">
                  <input type="radio" name="tone" className="size-4 accent-pen" checked={tone === t.key} onChange={() => { if (!keepEdits()) draft({ tone: t.key, message: null }); }} />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>
          <textarea className="field mt-3 min-h-72" rows={16} aria-label="Message to the client" value={text} onChange={(e) => draft({ message: e.target.value })} />
          <p className="mt-1 text-sm text-soft">{message === null ? "Follows the questions as you edit them." : "Edited by you. Changes to the questions no longer update it."}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CopyButton label="Copy message" text={text} />
            <button type="button" className="btn" disabled={message === null} onClick={() => { if (!keepEdits()) draft({ message: null }); }}>Regenerate from questions</button>
            <button type="button" className="btn" onClick={() => {
              if (!confirm("Bring back the original questions and message? Your changes to both are lost.")) return;
              draft({ questions: project.review.questions, message: null });
              toast("Original questions and message restored.");
            }}>Restore original</button>
          </div>
        </section>
      </div>
      <ClientReview project={project} update={update} />
    </>
  );
}

function Questions({ questions, onChange, edited }: { questions: ClientQuestion[]; onChange: (q: ClientQuestion[]) => void; edited: boolean }) {
  return (
    <section aria-labelledby="questions-heading" className="card">
      <CardHeader id="questions-heading" title="Questions for the client" note={edited ? "You edited the message, so regenerate it to include changes made here." : "Edit or remove any question. The message updates as you go."} />
      {!questions.length && <p className="mt-4">No open questions.</p>}
      {(["high", "medium", "low"] as const).map((priority) => {
        const group = questions.filter((q) => q.priority === priority);
        if (!group.length) return null;
        return (
          <div key={priority} className="mt-6">
            <h3 className="font-semibold">{PRIORITY_LABELS[priority]} ({group.length})</h3>
            <p className="text-sm text-soft">{PRIORITY_HINT[priority]}</p>
            <ul className="mt-3 space-y-5">
              {group.map((q) => {
                const n = questions.indexOf(q) + 1;
                return (
                  <li key={q.id}>
                    <textarea
                      className="field"
                      rows={Math.max(1, Math.ceil(q.question.length / 60))}
                      aria-label={`Question ${n}`}
                      value={q.question}
                      onChange={(e) => onChange(questions.map((x) => (x.id === q.id ? { ...x, question: e.target.value } : x)))}
                    />
                    <p className="mt-1 text-sm text-soft">Why ask: {q.reason}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <CopyButton label="Copy" name={`Copy question ${n}`} text={q.question} />
                      <button type="button" className="btn" aria-label={`Remove question ${n}`} onClick={() => onChange(questions.filter((x) => x.id !== q.id))}>Remove</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

const date = (iso: string) => new Date(iso).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });

function ClientReview({ project, update }: { project: Project; update: Update }) {
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const unread = project.responses.some((r) => r.unread);

  // Seen here, so the bell can stop.
  useEffect(() => {
    if (unread) update((p) => ({ ...p, responses: p.responses.map(({ unread: _seen, ...r }) => r) }));
  });

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const live = await createLiveShare(project);
      const { url, share } = live ? { url: "", share: live } : await createShare(project, location.origin);
      setUrl(url);
      update((p) => ({ ...p, shares: [...p.shares, share] }));
      if (live) toast("Review link ready. Copy it and send it to the client.");
    } catch (e) {
      setError(e instanceof TypeError ? "We couldn't reach BriefReady. Please try again." : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(share: Share) {
    if (!confirm("Cancel this link? The client can no longer open it. Answers you already have stay here.")) return;
    setError(null);
    try {
      await cancelShare(share);
      update((p) => ({ ...p, shares: p.shares.map((s) => (s.id === share.id ? { ...s, cancelledAt: new Date().toISOString() } : s)) }));
      toast("Link cancelled.");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function record() {
    const reply = await readResponseCode(code, project);
    if (typeof reply === "string") return setCodeError(reply);
    setCodeError(null);
    setCode("");
    update((p) => ({ ...p, responses: [...p.responses, reply] }));
    toast("Client response recorded.");
  }

  return (
    <section aria-labelledby="share-heading" className="card">
      <CardHeader id="share-heading" title="Client review" note="Send the edited brief for the client to approve or question. This records an answer; it is not a legal signature.">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={create}>{busy ? "Creating..." : "Create review link"}</button>
      </CardHeader>
      {error && <ErrorNotice message={error} />}
      {url && (
        <div className="mt-4 rounded-xl bg-desk p-4">
          <p className="text-sm">This link holds the brief itself, and nothing is stored on our server. Anyone with the link can read it. It cannot be withdrawn, and it expires after {SHARE_DAYS} days. The client sends you a code with the answer.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input className="field max-w-sm" readOnly aria-label="Review link" value={url} onFocus={(e) => e.target.select()} />
            <CopyButton label="Copy link" text={url} />
            <a className="link" href={url} target="_blank" rel="noreferrer">See what the client sees</a>
          </div>
        </div>
      )}
      {!project.shares.length && <p className="mt-4 text-sm text-soft">Not shared yet. This brief is a draft until the client answers.</p>}
      <ul className="mt-4 space-y-3">
        {project.shares.map((s, i) => <SharedCopy key={s.id} project={project} share={s} number={i + 1} onCancel={() => cancel(s)} />).reverse()}
      </ul>
      {project.shares.some((s) => !s.live) && (
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="font-medium">Record an answer sent as a code</h3>
          <p className="mt-1 text-sm text-soft">After answering, the client gets a response code to send you. Paste it here.</p>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); record(); }}>
            <input className="field max-w-sm" aria-label="Response code" value={code} onChange={(e) => setCode(e.target.value)} />
            <button type="submit" className="btn" disabled={!code.trim()}>Record response</button>
          </form>
          {codeError && <p role="alert" className="mt-2 text-sm text-risk">{codeError}</p>}
        </div>
      )}
    </section>
  );
}

/** One brief that was sent out, with its link and the answers to exactly that text. */
function SharedCopy({ project, share, number, onCancel }: { project: Project; share: Share; number: number; onCancel: () => void }) {
  const url = liveUrl(location.origin, share);
  const answers = project.responses.filter((r) => r.hash === share.hash);
  const latest = answers.at(-1);
  const open = isOpen(share);
  const changed = share.brief && JSON.stringify(share.brief) !== JSON.stringify(sharedSections(project));
  const state = share.cancelledAt ? `Cancelled ${date(share.cancelledAt)}` : !open ? "Expired" : latest ? `Works until ${date(share.expiresAt)}` : `Waiting for an answer. Works until ${date(share.expiresAt)}`;
  return (
    <li aria-label={`Shared copy ${number}`} className={`rounded-xl border border-l-4 border-line p-4 ${latest ? (latest.decision === "approved" ? "border-l-confirmed" : "border-l-unclear") : "border-l-pen"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Copy {number}, shared {date(share.createdAt)}{share.version ? `, scope version ${share.version}` : ""}</h3>
          <p className="text-sm text-soft">{state}</p>
        </div>
        {url && open && (
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton label="Copy link" name={`Copy link of copy ${number}`} text={url} />
            <a className="btn" href={url} target="_blank" rel="noreferrer">Open</a>
            <button type="button" className="btn text-risk" onClick={onCancel}>Cancel link</button>
          </div>
        )}
      </div>
      {url && open && !latest && <p className="mt-2 text-sm">The answer appears here by itself while BriefReady is open. The brief is encrypted in your browser first, so only someone with the link can read it.</p>}
      {answers.map((r) => (
        <div key={r.respondedAt} className="mt-3">
          <p className="font-medium">{r.decision === "approved" ? "✓ Approved" : "? Changes requested"} by {r.name}</p>
          <p className="text-sm text-soft">{date(r.respondedAt)}</p>
          {r.comment && <p className="mt-1 whitespace-pre-wrap wrap-break-word">{r.comment}</p>}
          {r.notes?.map((n, i) => <p key={i} className="mt-1.5 border-l-4 border-unclear pl-3 text-sm wrap-break-word"><span className="text-soft">{n.label}: {n.line.split("\n")[0]}</span><span className="block text-base whitespace-pre-wrap">{n.comment}</span></p>)}
        </div>
      ))}
      {latest?.decision === "approved" && changed && <p className="notice mt-3">You changed the brief after sharing this copy, so the approval does not cover the changes. Share a new copy.</p>}
      {share.brief && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">Exactly what the client was shown</summary>
          <dl className="mt-2 space-y-2">{share.brief.map((s) => <div key={s.label}><dt className="text-soft">{s.label}</dt>{s.lines.map((l, i) => <dd key={i} className="whitespace-pre-wrap wrap-break-word">{l}</dd>)}</div>)}</dl>
        </details>
      )}
    </li>
  );
}
