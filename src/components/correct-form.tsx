"use client";

import { useState, type FormEvent } from "react";
import type { Correction } from "@/lib/correct";
import { errorMessage } from "@/lib/errors";
import { TOPIC_KEYS, TOPICS, type Topic } from "@/lib/topics";
import { ReconsiderResponseSchema, type Decision, type Finding, type Project } from "@/lib/types";
import { ErrorNotice, Working } from "./ui";

const CHOICES: Record<Decision, string> = {
  required: "Confirmed: the client wants it",
  excluded: "Confirmed: the client does not want it",
  tentative: "Unclear: only being considered",
  conditional: "Unclear: depends on something else",
  ambiguous: "Unclear: the meaning is open",
  conflicting: "Unclear: the client contradicts themselves",
  unanswered: "Missing: the client has not said",
};

/** Returns an error message from `onSave`, or null when it was saved. */
export function CorrectForm({ project, finding, onSave, onCancel }: { project: Project; finding: Finding | null; onSave: (c: Correction) => string | null; onCancel: () => void }) {
  const [form, setForm] = useState<Correction>({ title: finding?.title ?? "", decision: finding?.decision ?? "required", topic: finding?.topic ?? "features", quote: finding?.evidenceQuote ?? "", question: finding?.question ?? "" });
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const set = (part: Partial<Correction>) => { setError(null); setForm((f) => ({ ...f, ...part })); };
  const open = form.decision !== "required" && form.decision !== "excluded";

  function save(e: FormEvent) {
    e.preventDefault();
    setError(onSave(form));
  }

  async function askAgain() {
    setAsking(true);
    setError(null);
    setAnswer("");
    try {
      const response = await fetch("/api/reconsider", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestText: project.originalRequest, messages: project.messages, title: form.title, decision: form.decision, quote: form.quote || null, note }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) return setError(errorMessage(response.status, data, "We couldn't ask the AI right now."));
      const { finding: f } = ReconsiderResponseSchema.parse(data);
      if (!f) return setAnswer("The AI could not support this with the client’s words. Set it yourself if you know better.");
      set({ title: f.title, decision: f.decision, topic: f.topic, quote: f.evidenceQuote ?? "", question: f.question ?? "" });
      setAnswer(`${f.detail} The form now shows this suggestion. Nothing is saved yet.`);
    } catch {
      setError("We couldn't reach BriefReady. You can still set this point yourself.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <form onSubmit={save} aria-label={finding ? `Correct: ${finding.title}` : "Add a missed point"} className="mt-4 space-y-4 rounded-xl border border-pen bg-tint/50 p-4">
      <label className="block text-sm"><span className="font-medium">Name</span><input className="field mt-1 text-base" required maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm"><span className="font-medium">What the client decided</span>
          <select className="btn mt-1 min-h-11 w-full" value={form.decision} onChange={(e) => set({ decision: e.target.value as Decision })}>
            {(Object.keys(CHOICES) as Decision[]).filter((d) => d !== "conflicting" || finding?.decision === "conflicting").map((d) => <option key={d} value={d}>{CHOICES[d]}</option>)}
          </select>
        </label>
        <label className="block text-sm"><span className="font-medium">About</span>
          <select className="btn mt-1 min-h-11 w-full" value={form.topic} onChange={(e) => set({ topic: e.target.value as Topic })}>{TOPIC_KEYS.map((t) => <option key={t} value={t}>{TOPICS[t].label}</option>)}</select>
        </label>
      </div>
      {form.decision !== "unanswered" && (
        <label className="block text-sm"><span className="font-medium">Client’s words (optional)</span>
          <textarea rows={1} className="field mt-1 text-base" value={form.quote} onChange={(e) => set({ quote: e.target.value })} />
          <span className="mt-1 block text-soft">Copied exactly from the message. Without them, the brief says you added this point.</span>
        </label>
      )}
      {open && <label className="block text-sm"><span className="font-medium">Question for the client</span><textarea rows={1} className="field mt-1 text-base" value={form.question} onChange={(e) => set({ question: e.target.value })} /></label>}
      {finding && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Ask the AI to look again</summary>
          <label className="mt-2 block"><span>What did it get wrong?</span><textarea rows={1} className="field mt-1 text-base" maxLength={500} placeholder="The client only said they might need this." value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" className="btn mt-2" disabled={!note.trim() || asking} onClick={askAgain}>{asking ? "Asking..." : "Ask again"}</button>
          {asking && <Working>Reading the request again...</Working>}
        </details>
      )}
      <p role="status" className="text-sm empty:hidden">{answer}</p>
      {error && <ErrorNotice message={error} />}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary">{finding ? "Save correction" : "Add point"}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
