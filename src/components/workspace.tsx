"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { fullText } from "@/lib/export";
import { MAX_LENGTH, type AnalyzeResponse, type Status } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { BriefEditor, ChecklistEditor, ClientQuestions } from "./draft";
import { Findings, OriginalRequest } from "./findings";

const EXAMPLE = `Hi, we need a modern website for our small consulting business. It should have Home, About and Contact pages, plus a form so visitors can send enquiries. Please make it mobile-friendly. We can share the logo, but we are still preparing the text. Ideally, launch ASAP. Keep it simple.`;
const OFFLINE = "We couldn't reach BriefReady. Your text is still here, so please try again.";

export function Workspace() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [edited, setEdited] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const length = text.trim().length;
  const review = result?.review;

  useEffect(() => {
    document.getElementById("active-evidence")?.scrollIntoView({ block: "center" });
  }, [activeId]);

  async function analyse(requestText: string) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestText }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) return setError(data?.error ?? OFFLINE);
      setResult(data);
      setEdited(false);
      setActiveId(null);
      setTimeout(() => resultHeading.current?.focus());
    } catch {
      setError(OFFLINE);
    } finally {
      setLoading(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (length && length <= MAX_LENGTH && !loading) analyse(text);
  }

  function regenerate() {
    if (edited && !confirm("Regenerating replaces the current draft, including your edits. Continue?")) return;
    analyse(result!.originalRequest);
  }

  function newReview() {
    if (edited && !confirm("Start a new review? This clears the request and your edits.")) return;
    setResult(null);
    setText("");
    setEdited(false);
    setError(null);
  }

  function change(part: Partial<AnalyzeResponse["review"]>) {
    setEdited(true);
    setResult((r) => r && { ...r, review: { ...r.review, ...part } });
  }

  function download() {
    const url = URL.createObjectURL(new Blob([fullText(review!.brief, review!.checklist, review!.questions)], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: "briefready-draft.md" }).click();
    URL.revokeObjectURL(url);
  }

  const count = (s: Status) => review?.findings.filter((f) => f.status === s).length ?? 0;

  const status = (
    <>
      <p role="status" className={loading ? "mt-4 rounded-md bg-desk p-3 motion-safe:animate-pulse" : "sr-only"}>
        {loading ? "Reviewing explicit details, unclear wording and missing decisions..." : review ? "Review ready." : ""}
      </p>
      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-red-800 bg-red-50 p-3 text-red-900">
          <p>{error}</p>
          <button type="button" className="btn text-ink" onClick={() => (result ? regenerate() : analyse(text))}>Try again</button>
        </div>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3">
        <p className="text-xl font-semibold tracking-tight">Brief<span className="bg-unclear-mark px-0.5">Ready</span></p>
        <div className="no-print flex items-center gap-4 text-sm">
          <a href="#privacy" className="underline underline-offset-2">Privacy</a>
          {review && <button type="button" className="btn" disabled={loading} onClick={newReview}>New review</button>}
        </div>
      </header>

      <main className="space-y-5">
        {!result ? (
          <div className="mx-auto max-w-3xl pt-6 sm:pt-12">
            <h1 className="font-serif text-4xl leading-tight text-balance sm:text-5xl">See what your client actually asked for.</h1>
            <p className="mt-3 text-lg text-soft">
              Paste a project request. You get what is confirmed, what is unclear and what is missing, each traced to the client’s own words.
            </p>
            <form onSubmit={submit} className="card mt-7">
              <label htmlFor="request" className="font-medium">Project request</label>
              <textarea
                id="request"
                rows={10}
                className="field mt-2 min-h-56 max-h-[60vh] font-serif text-lg"
                placeholder="Paste a project request to create your first brief."
                value={text}
                disabled={loading}
                aria-describedby="request-hint"
                onChange={(e) => setText(e.target.value)}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p id="request-hint" className={`text-sm ${length > MAX_LENGTH ? "font-medium text-red-800" : "text-soft"}`}>
                  {length.toLocaleString("en")} / {MAX_LENGTH.toLocaleString("en")} characters
                  {length > MAX_LENGTH && ". Please shorten the request."}
                </p>
                <div className="flex gap-2">
                  <button type="button" className="btn" disabled={loading} onClick={() => setText(EXAMPLE)}>Use an example</button>
                  <button type="submit" className="btn btn-primary" disabled={!length || length > MAX_LENGTH || loading}>
                    {loading ? "Analysing..." : "Analyse"}
                  </button>
                </div>
              </div>
              {length > 0 && length < 60 && !loading && (
                <p className="mt-3 text-sm">This request is very short. We can still review it, but expect more unanswered decisions.</p>
              )}
              {status}
            </form>
          </div>
        ) : (
          <>
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 ref={resultHeading} tabIndex={-1} className="font-serif text-2xl outline-none sm:text-3xl">
                  {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing
                </h1>
                <div className="no-print flex flex-wrap gap-2">
                  <CopyButton label="Copy all" text={fullText(result.review.brief, result.review.checklist, result.review.questions)} />
                  <button type="button" className="btn" onClick={download}>Download Markdown</button>
                  <button type="button" className="btn" onClick={() => print()}>Print or PDF</button>
                  <button type="button" className="btn" disabled={loading} onClick={regenerate}>Regenerate draft</button>
                </div>
              </div>
              <p className="mt-2 text-sm text-soft">
                Review this draft before sharing. BriefReady identifies what the request says and what it leaves open; it does not confirm agreement with the client.
              </p>
              {result.review.mode === "basic" && (
                <p className="mt-3 rounded-md border border-unclear bg-unclear-mark/40 p-3">
                  <strong>Basic scan, not a full analysis.</strong> The AI provider is not available, so this uses keyword rules. It can miss points and misread context, so check every line against the request.
                </p>
              )}
              {result.review.needsReview.length > 0 && (
                <p className="mt-3 rounded-md border border-unclear p-3">
                  <strong>Needs human review.</strong> These points were left out because their quotes could not be found in the request: {result.review.needsReview.join("; ")}.
                </p>
              )}
              {status}
            </div>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <OriginalRequest text={result.originalRequest} findings={result.review.findings} activeId={activeId} />
              <Findings findings={result.review.findings} activeId={activeId} onSelect={setActiveId} />
            </div>
            <BriefEditor brief={result.review.brief} findings={result.review.findings} onChange={(brief) => change({ brief })} />
            <ChecklistEditor items={result.review.checklist} onChange={(checklist) => change({ checklist })} />
            <ClientQuestions questions={result.review.questions} onChange={(questions) => change({ questions })} />
          </>
        )}
      </main>

      <footer id="privacy" className="mt-10 max-w-3xl space-y-2 text-sm text-soft">
        <p>
          <strong className="text-ink">Privacy.</strong> When you press Analyse, your text goes to our server and, for AI reviews, to Anthropic’s Claude model. BriefReady does not store or log it, but the AI provider may keep it for a limited time under its own policy. Remove confidential details first.
        </p>
        <p>
          <strong className="text-ink">Limits.</strong> A verified quote proves the words are in the request, not that they were interpreted correctly. One request is reviewed at a time.
        </p>
      </footer>
    </div>
  );
}
