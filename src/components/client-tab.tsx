"use client";

import { useState } from "react";
import { clarificationMessage, confirmedTitles, PRIORITY_LABELS } from "@/lib/messages";
import { createShare, readResponseCode } from "@/lib/share";
import type { ClientQuestion, Impact, Project, Tone } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { CardHeader, toast } from "./ui";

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
  const [error, setError] = useState<string | null>(null);

  async function create() {
    const { url, share } = await createShare(project, location.origin);
    setUrl(url);
    update((p) => ({ ...p, shares: [...p.shares, share] }));
  }

  async function record() {
    const reply = await readResponseCode(code, project);
    if (typeof reply === "string") return setError(reply);
    setError(null);
    setCode("");
    update((p) => ({ ...p, responses: [...p.responses, reply] }));
    toast("Client response recorded.");
  }

  return (
    <section aria-labelledby="share-heading" className="card">
      <CardHeader id="share-heading" title="Client review" note="Send the edited brief for the client to approve or question. This records an answer; it is not a legal signature." />
      <div className="mt-5 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="font-medium">1. Share the brief</h3>
          <p className="mt-1 text-sm text-soft">The link holds the brief itself, and nothing is stored on our server. Anyone with the link can read it, and it cannot be withdrawn. It expires after 14 days.</p>
          <button type="button" className="btn btn-primary mt-3" onClick={create}>Create review link</button>
          {url && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input className="field max-w-sm" readOnly aria-label="Review link" value={url} onFocus={(e) => e.target.select()} />
              <CopyButton label="Copy link" text={url} />
              <a className="link" href={url} target="_blank" rel="noreferrer">See what the client sees</a>
            </div>
          )}
        </div>
        <div>
          <h3 className="font-medium">2. Record the answer</h3>
          <p className="mt-1 text-sm text-soft">After answering, the client gets a response code to send you. Paste it here.</p>
          <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); record(); }}>
            <input className="field max-w-sm" aria-label="Response code" value={code} onChange={(e) => setCode(e.target.value)} />
            <button type="submit" className="btn" disabled={!code.trim()}>Record response</button>
          </form>
          {error && <p role="alert" className="mt-2 text-sm text-risk">{error}</p>}
        </div>
      </div>
      <h3 className="mt-6 font-medium">Responses</h3>
      {!project.responses.length && <p className="mt-1 text-sm text-soft">None yet. This brief is a draft until the client answers.</p>}
      <ul className="mt-2 space-y-3">
        {project.responses.map((r) => (
          <li key={r.hash + r.respondedAt} className={`rounded-md border border-l-4 border-line p-3 ${r.decision === "approved" ? "border-l-confirmed" : "border-l-unclear"}`}>
            <p className="font-medium">{r.decision === "approved" ? "✓ Approved" : "? Changes requested"} by {r.name}</p>
            <p className="text-sm text-soft">{date(r.respondedAt)}, for the brief shared {date(project.shares.find((s) => s.hash === r.hash)?.createdAt ?? r.respondedAt)}</p>
            {r.comment && <p className="mt-1 whitespace-pre-wrap wrap-break-word">{r.comment}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
