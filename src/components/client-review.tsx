"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createResponseCode, openShare } from "@/lib/share";
import type { ClientResponse, SharedBrief } from "@/lib/types";
import { CopyButton } from "./copy-button";

type State = "loading" | "invalid" | "expired" | { shared: SharedBrief; hash: string };

export function ClientReviewPage() {
  const [state, setState] = useState<State>("loading");
  const [decision, setDecision] = useState<ClientResponse["decision"] | "">("");
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    const load = () => openShare(location.hash).then((r) => { setCode(""); setState(!r ? "invalid" : new Date(r.shared.expiresAt) < new Date() ? "expired" : r); });
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (typeof state === "string" || !decision) return;
    setCode(await createResponseCode({ hash: state.hash, decision, name: name.trim(), comment: comment.trim(), respondedAt: new Date().toISOString() }));
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <p className="text-xl font-semibold tracking-tight">Brief<span className="bg-unclear-mark px-0.5">Ready</span></p>
      <main className="mt-8 space-y-5">
        {state === "loading" && <p role="status">Opening the brief...</p>}
        {state === "invalid" && <><h1 className="font-serif text-3xl">This review link is not complete</h1><p>Ask the person who sent it to copy the whole link again.</p></>}
        {state === "expired" && <><h1 className="font-serif text-3xl">This review link has expired</h1><p>Ask the person who sent it for a new one.</p></>}
        {typeof state === "object" && (
          <>
            <h1 className="font-serif text-3xl wrap-break-word">Please review this project brief</h1>
            <p className="text-soft">This is a proposed scope for “{state.shared.name}”. Lines marked “To be confirmed” are still open. Nothing is agreed until you answer.</p>
            <section aria-label="Proposed brief" className="card divide-y divide-line">
              {state.shared.brief.map((s) => (
                <div key={s.label} className="py-4 first:pt-0 last:pb-0">
                  <h2 className="font-medium">{s.label}</h2>
                  <ul className="mt-1 space-y-1">{s.lines.map((l, i) => <li key={i} className="whitespace-pre-wrap wrap-break-word">{l}</li>)}</ul>
                </div>
              ))}
            </section>
            {code ? (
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
                <label className="block"><span className="font-medium">Your name</span><input className="field mt-1" required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} /></label>
                <label className="block"><span className="font-medium">{decision === "changes" ? "What should change?" : "Comment (optional)"}</span><textarea className="field mt-1 min-h-24" required={decision === "changes"} maxLength={4000} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
                <button type="submit" className="btn btn-primary">Create my response</button>
                <p className="text-sm text-soft">This records your answer. It is not a legal signature. The brief is in the link itself and was not sent to our server.</p>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
