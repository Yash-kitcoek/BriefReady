"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createProject, EXAMPLES } from "@/lib/project";
import { loadInput, loadSettings, saveInput, saveProject } from "@/lib/storage";
import { TEMPLATE_KEYS, TEMPLATES, type Template } from "@/lib/templates";
import { MAX_LENGTH } from "@/lib/types";
import { Mascot } from "./mascot";
import { PageTitle, Shell } from "./shell";
import { ErrorNotice, Working } from "./ui";
import { useAnalysis } from "./use-analysis";

const NEXT = [
  { name: "Analyse", text: "Every point is confirmed, unclear or missing, with the client’s own words." },
  { name: "Clarify", text: "Send the open questions as one message and settle them." },
  { name: "Finalise", text: "Agree on the scope, then check new messages against it." },
];

export function Privacy() {
  return (
    <div id="privacy" className="mt-10 grid scroll-mt-24 gap-6 border-t border-line pt-6 text-sm text-soft md:grid-cols-3">
      <p><strong className="text-ink">Privacy.</strong> Analysing sends your text to our server and, for AI reviews, to an AI provider (Groq or Anthropic, depending on how this site is set up). BriefReady does not store or log it there. The AI provider may keep it for a limited time under its own policy, so remove confidential details first.</p>
      <p><strong className="text-ink">Saved projects.</strong> Drafts stay in this browser, unencrypted. Anyone who can use this browser profile can read them. Delete a project when you no longer need it.</p>
      <p><strong className="text-ink">Limits.</strong> A checked quote proves the words are in the message, not that they were understood correctly. Read every draft before you share it.</p>
    </div>
  );
}

export function NewProject() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [template, setTemplate] = useState<Template>();
  const [ready, setReady] = useState(false);
  const { loading, error, analyse } = useAnalysis();

  // Browser storage is not available while the page is rendered on the server.
  useEffect(() => { setText(loadInput()); setReady(true); }, []);

  // Before the page is interactive a click would be lost, so the controls start disabled.
  const busy = loading || !ready;
  const length = text.trim().length;

  function type(value: string) {
    setText(value);
    saveInput(value);
  }

  const start = () => analyse(text, template, (r) => {
    const project = createProject(r, false, template);
    project.estimate = { ...project.estimate, ...loadSettings().estimate };
    saveProject(project);
    saveInput("");
    router.push(`/app/project?id=${project.id}`);
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (length && length <= MAX_LENGTH) start();
  }

  return (
    <Shell>
      <PageTitle title="Paste a client request" note="You will see what the client confirmed, what is unclear and what they left out." />
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <form onSubmit={submit} className="card">
          <label htmlFor="request" className="font-semibold">Client request</label>
          <p id="request-help" className="text-sm text-soft">Paste an email, chat message or call notes.</p>
          <textarea
            id="request"
            className="field mt-2 max-h-[60vh] min-h-44 text-lg"
            placeholder="Hi, I need a website for..."
            value={text}
            disabled={busy}
            aria-describedby="request-help request-count"
            onChange={(e) => type(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Try an example:</span>
            {EXAMPLES.map((x) => <button key={x.label} type="button" className="btn" disabled={busy} onClick={() => type(x.text)}>{x.label}</button>)}
          </div>
          <label className="mt-5 block">
            <span className="font-semibold">Project type (optional)</span>
            <select className="btn mt-1 block min-h-11 w-full sm:w-72" disabled={busy} aria-describedby="template-help" value={template ?? ""} onChange={(e) => setTemplate((e.target.value || undefined) as Template | undefined)}>
              <option value="">Not sure, or something else</option>
              {TEMPLATE_KEYS.map((k) => <option key={k} value={k}>{TEMPLATES[k].label}</option>)}
            </select>
          </label>
          <p id="template-help" className="mt-1 text-sm text-soft">Adds questions that matter for this kind of project. It never confirms anything for the client.</p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p id="request-count" className={`text-sm ${length > MAX_LENGTH ? "font-medium text-risk" : "text-soft"}`}>
              {length.toLocaleString("en")} / {MAX_LENGTH.toLocaleString("en")} characters
              {length > MAX_LENGTH && ". Please shorten the request."}
            </p>
            <button type="submit" className="btn btn-primary min-h-11" disabled={!length || length > MAX_LENGTH || busy}>
              {loading ? "Analysing..." : "Analyse request"}
            </button>
          </div>
          {length > 0 && length < 60 && !loading && (
            <p className="mt-3 text-sm">This request is very short. We can still review it, but expect more unanswered decisions.</p>
          )}
          {loading && <Working>Reading the request, checking every quote and looking for missing decisions...</Working>}
          {error && <ErrorNotice message={error} onRetry={length ? start : undefined} />}
        </form>
        <section aria-labelledby="next-heading" className="card">
          <Mascot className="mx-auto w-36 max-xl:hidden" />
          <h2 id="next-heading" className="mt-2 text-lg font-bold">What happens next</h2>
          <ol className="mt-3 space-y-4">
            {NEXT.map((s, i) => (
              <li key={s.name} className="flex gap-3">
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-tint font-bold text-pen">{i + 1}</span>
                <p><strong className="block">{s.name}</strong><span className="text-soft">{s.text}</span></p>
              </li>
            ))}
          </ol>
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-sm text-soft">New here? Look around a finished project first. It uses the basic keyword scan, and nothing is sent to our server.</p>
            <Link href="/app/project?id=example" className="btn mt-3">Open the example project</Link>
          </div>
        </section>
      </div>
      <Privacy />
    </Shell>
  );
}
