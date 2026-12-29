"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createResponseCode, openLiveShare, openShare, sendAnswer } from "@/lib/share";
import type { ClientResponse, SharedBrief } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { Brand } from "./logo";
import { ErrorNotice } from "./ui";

type Live = { id: string; key: string };
type Open = { shared: SharedBrief; hash: string; live: Live | null; answers: ClientResponse[] };
type Closed = "loading" | "invalid" | "expired" | "cancelled" | "offline";

const CLOSED: Record<Exclude<Closed, "loading">, { title: string; text: string }> = {
  invalid: { title: "This review link is not complete", text: "Ask the person who sent it to copy the whole link again." },
  expired: { title: "This review link has expired", text: "Ask the person who sent it for a new one." },
  cancelled: { title: "This review link was cancelled", text: "The person who sent it withdrew this brief. Ask them for a new link." },
  offline: { title: "The brief could not be opened", text: "Check your connection and load this page again." },
};
const time = (iso: string) => new Date(iso).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });

async function load(): Promise<Open | Closed> {
  const id = new URLSearchParams(location.search).get("id");
  const key = location.hash.slice(1);
  if (id) {
    const result = await openLiveShare(id, key);
    return typeof result === "string" ? result : { ...result, live: { id, key } };
  }
  const result = await openShare(location.hash);
  if (!result) return "invalid";
  return new Date(result.shared.expiresAt) < new Date() ? "expired" : { ...result, live: null, answers: [] };
}

export function ClientReviewPage() {
  const [state, setState] = useState<Open | Closed>("loading");
  const [decision, setDecision] = useState<ClientResponse["decision"] | "">("");
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const open = () => load().then((next) => { setCode(""); setSent(false); setState(next); });
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const lines = typeof state === "string" ? [] : state.shared.brief.flatMap((s) => s.lines.map((line, i) => ({ id: `${s.label}|${i}`, label: s.label, line })));
  const written = lines.flatMap(({ id, label, line }) => (notes[id]?.trim() ? [{ label, line, comment: notes[id].trim() }] : []));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (typeof state === "string" || !decision || sending) return;
    const reply: ClientResponse = { hash: state.hash, decision, name: name.trim(), comment: comment.trim(), respondedAt: new Date().toISOString(), ...(written.length && { notes: written }) };
    if (!state.live) return setCode(await createResponseCode(reply));
    setSending(true);
    const problem = await sendAnswer(state.live.id, state.live.key, reply);
    setSending(false);
    setError(problem);
    if (problem) return;
    setState({ ...state, answers: [...state.answers, reply] });
    setSent(true);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Brand />
      <main className="mt-8 space-y-5">
        {state === "loading" && <p role="status">Opening the brief...</p>}
        {typeof state === "string" && state !== "loading" && <><h1 className="text-3xl font-bold tracking-tight">{CLOSED[state].title}</h1><p>{CLOSED[state].text}</p></>}
        {typeof state === "object" && (
          <>
            <h1 className="text-3xl font-bold tracking-tight wrap-break-word">Please review this project brief</h1>
            <p className="text-soft">This is a proposed scope for “{state.shared.name}”. Lines marked “To be confirmed” are still open. Nothing is agreed until you answer.</p>
            {state.answers.length > 0 && !sent && (
              <section aria-label="Answers so far" className="rounded-xl bg-tint p-4 text-sm">
                <h2 className="font-semibold">Answers so far</h2>
                <ul className="mt-1">{state.answers.map((a) => <li key={a.respondedAt}>{a.name} {a.decision === "approved" ? "approved this scope" : "asked for changes"}, {time(a.respondedAt)}</li>)}</ul>
                <p className="mt-1 text-soft">You can answer again below. The latest answer counts.</p>
              </section>
            )}
            <section aria-label="Proposed brief" className="card divide-y divide-line">
              {state.shared.brief.map((s) => (
                <div key={s.label} className="py-4 first:pt-0 last:pb-0">
                  <h2 className="font-medium">{s.label}</h2>
                  <ul className="mt-1 space-y-1">
                    {s.lines.map((l, i) => <Line key={i} text={l} note={notes[`${s.label}|${i}`]} locked={sent || !!code} onNote={(note) => setNotes((n) => ({ ...n, [`${s.label}|${i}`]: note }))} />)}
                  </ul>
                </div>
              ))}
            </section>
            {sent ? (
              <section aria-labelledby="sent-heading" className="card">
                <h2 id="sent-heading" role="status" className="text-lg font-semibold">✓ Your answer was sent</h2>
                <p className="mt-1">You {decision === "approved" ? "approved this scope" : "asked for changes"}. The person who sent the link sees it in their project. You can close this page.</p>
                <button type="button" className="btn mt-3" onClick={() => setSent(false)}>Change my answer</button>
              </section>
            ) : code ? (
              <section aria-labelledby="send-heading" className="card">
                <h2 id="send-heading" className="text-lg font-semibold">One last step: send your answer</h2>
                <p className="mt-1">BriefReady does not send it for you. Copy this code and reply with it to the person who sent you the link.</p>
                <textarea readOnly className="field mt-3 text-sm break-all" aria-label="Your response code" value={code} onFocus={(e) => e.target.select()} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton label="Copy response code" text={code} />
                  <button type="button" className="btn" onClick={() => setCode("")}>Change my answer</button>
                </div>
              </section>
            ) : (
              <form onSubmit={submit} className="card space-y-4">
                <fieldset>
                  <legend className="text-lg font-semibold">Your answer</legend>
                  <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-2"><input type="radio" name="decision" required className="size-4 accent-pen" checked={decision === "approved"} onChange={() => setDecision("approved")} />I approve this scope</label>
                  <label className="flex min-h-10 cursor-pointer items-center gap-2"><input type="radio" name="decision" required className="size-4 accent-pen" checked={decision === "changes"} onChange={() => setDecision("changes")} />I want changes</label>
                </fieldset>
                {written.length > 0 && <p className="text-sm">{written.length} {written.length === 1 ? "comment" : "comments"} on the brief will be sent with your answer.</p>}
                <label className="block"><span className="font-medium">Your name</span><input className="field mt-1" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} /></label>
                <label className="block"><span className="font-medium">{decision === "changes" && !written.length ? "What should change?" : "Comment (optional)"}</span><textarea className="field mt-1 min-h-24" required={decision === "changes" && !written.length} maxLength={4000} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
                {error && <ErrorNotice message={error} />}
                <button type="submit" className="btn btn-primary" disabled={sending}>{state.live ? (sending ? "Sending..." : "Send my answer") : "Create my response"}</button>
                <p className="text-sm text-soft">This records your answer. It is not a legal signature. {state.live ? "The brief and your answer are encrypted. Only people with this link can read them." : "The brief is in the link itself and was not sent to our server."}</p>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Line({ text, note, locked, onNote }: { text: string; note: string | undefined; locked: boolean; onNote: (note: string) => void }) {
  const [open, setOpen] = useState(false);
  const short = text.split("\n")[0];
  return (
    <li>
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 whitespace-pre-wrap wrap-break-word">{text}</span>
        {!locked && !open && <button type="button" className="link min-h-0 shrink-0" aria-label={`Comment on: ${short}`} onClick={() => setOpen(true)}>{note ? "Edit" : "Comment"}</button>}
      </div>
      {open && !locked ? (
        <div className="mt-1 mb-2 flex items-start gap-2">
          <textarea rows={1} autoFocus className="field" maxLength={1000} aria-label={`Your comment on: ${short}`} value={note ?? ""} onChange={(e) => onNote(e.target.value)} />
          <button type="button" className="btn" onClick={() => setOpen(false)}>Done</button>
        </div>
      ) : note?.trim() && <p className="mt-0.5 mb-1 border-l-4 border-unclear pl-2 text-sm whitespace-pre-wrap wrap-break-word">{note}</p>}
    </li>
  );
}
