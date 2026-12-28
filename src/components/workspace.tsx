"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { errorMessage } from "@/lib/errors";
import { fullText } from "@/lib/export";
import { createProject, exampleProject, EXAMPLES, isEdited, withNewReview } from "@/lib/project";
import { clearActive, deleteProject, listProjects, loadActive, loadInput, parseProjectFile, saveInput, saveProject } from "@/lib/storage";
import { TEMPLATE_KEYS, TEMPLATES, type Template } from "@/lib/templates";
import { AnalyzeResponseSchema, MAX_LENGTH, type AnalyzeResponse, type Project } from "@/lib/types";
import { ProjectView } from "./project-view";
import { SiteHeader } from "./site-header";
import { ErrorNotice, toast, Toaster, Working } from "./ui";

const OFFLINE = "We couldn't reach BriefReady. Your text is still here, so please try again.";

export function Workspace() {
  const [text, setText] = useState("");
  const [template, setTemplate] = useState<Template>();
  const [project, setProject] = useState<Project | null>(null);
  const [saved, setSaved] = useState<Project[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Browser storage is not available while the page is rendered on the server.
  useEffect(() => {
    setProject(loadActive());
    setText(loadInput());
    setSaved(listProjects());
    setReady(true);
  }, []);
  useEffect(() => {
    if (project) setSaveFailed(!saveProject(project));
  }, [project]);

  // Before the page is interactive a click would be lost, so the controls start disabled.
  const busy = loading || !ready;
  const length = text.trim().length;

  function type(value: string) {
    setText(value);
    saveInput(value);
  }

  function open(next: Project) {
    setProject(next);
    setError(null);
    scrollTo(0, 0);
    setTimeout(() => heading.current?.focus());
  }

  function close() {
    clearActive();
    setProject(null);
    setError(null);
    setSaved(listProjects());
    scrollTo(0, 0);
  }

  async function analyse(requestText: string, template: Template | undefined, onDone: (r: AnalyzeResponse) => void) {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requestText, template }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) return setError(errorMessage(response.status, data, OFFLINE));
      onDone(AnalyzeResponseSchema.parse(data));
    } catch {
      setError(OFFLINE);
    } finally {
      setLoading(false);
    }
  }

  const start = () => analyse(text, template, (r) => { type(""); setTemplate(undefined); open(createProject(r, false, template)); });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (length && length <= MAX_LENGTH) start();
  }

  function regenerate() {
    if (!project) return;
    if (isEdited(project) && !confirm("Regenerating replaces the brief, assumptions, checklist, questions and message, including your edits and settled points. Saved scope versions stay. Continue?")) return;
    analyse(project.originalRequest, project.template, (r) => {
      setProject((p) => p && { ...withNewReview(p, r.review), updatedAt: new Date().toISOString() });
      toast("New analysis ready.");
    });
  }

  function remove(target: Project) {
    if (!confirm(`Delete "${target.name}" from this browser? This cannot be undone.`)) return;
    deleteProject(target.id);
    toast("Project deleted.");
    close();
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const imported = file && parseProjectFile(await file.text());
    if (!imported) return setError("This is not a BriefReady project file.");
    // A new id, so an import never overwrites a saved project.
    open({ ...imported, id: crypto.randomUUID() });
  }

  const update = (change: (p: Project) => Project) => setProject((p) => p && { ...change(p), updatedAt: new Date().toISOString() });

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8 print:hidden">
        <SiteHeader>
            {!project && <Link href="/#how-it-works" className="nav-link">How it works</Link>}
            <a href="#privacy" className="nav-link">Privacy</a>
            {project && <button type="button" className="btn" disabled={busy} onClick={close}>New request</button>}
        </SiteHeader>

        <main className="mt-6 space-y-10">
          {project ? (
            <ProjectView
              key={project.id}
              project={project} update={update} heading={heading} saveFailed={saveFailed} loading={loading}
              error={error} onRegenerate={regenerate} onDelete={() => remove(project)}
            />
          ) : (
            <>
              <div className="grid items-start gap-x-10 gap-y-8 pt-4 lg:grid-cols-[1.15fr_1fr] lg:pt-10">
                <div>
                  <h1 className="font-serif text-[clamp(2.4rem,1.6rem+3vw,4rem)] leading-tight text-balance">Paste a client request</h1>
                  <p className="mt-4 text-lg text-soft">
                    You will see what the client confirmed, what is unclear and what they left out.
                  </p>
                  <form onSubmit={submit} className="card mt-6">
                    <label htmlFor="request" className="font-medium">Client request</label>
                    <p id="request-help" className="text-sm text-soft">Paste an email, chat message or call notes.</p>
                    <textarea
                      id="request"
                      className="field mt-2 max-h-[60vh] min-h-44 font-serif text-lg"
                      placeholder="Hi, I need a website for..."
                      value={text}
                      disabled={busy}
                      aria-describedby="request-help request-count"
                      onChange={(e) => type(e.target.value)}
                    />
                    <label className="mt-3 block">
                      <span className="font-medium">Project type (optional)</span>
                      <select className="btn mt-1 block min-h-11 w-full sm:w-72" disabled={busy} aria-describedby="template-help" value={template ?? ""} onChange={(e) => setTemplate((e.target.value || undefined) as Template | undefined)}>
                        <option value="">Not sure, or something else</option>
                        {TEMPLATE_KEYS.map((k) => <option key={k} value={k}>{TEMPLATES[k].label}</option>)}
                      </select>
                    </label>
                    <p id="template-help" className="mt-1 text-sm text-soft">Adds questions that matter for this kind of project. It never confirms anything for the client.</p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <p id="request-count" className={`text-sm ${length > MAX_LENGTH ? "font-medium text-risk" : "text-soft"}`}>
                        {length.toLocaleString("en")} / {MAX_LENGTH.toLocaleString("en")} characters
                        {length > MAX_LENGTH && ". Please shorten the request."}
                      </p>
                      <button type="submit" className="btn btn-primary" disabled={!length || length > MAX_LENGTH || busy}>
                        {loading ? "Analysing..." : "Analyse request"}
                      </button>
                    </div>
                    {length > 0 && length < 60 && !loading && (
                      <p className="mt-3 text-sm">This request is very short. We can still review it, but expect more unanswered decisions.</p>
                    )}
                    {loading && <Working>Reading the request, checking every quote and looking for missing decisions...</Working>}
                    {error && <ErrorNotice message={error} onRetry={length ? start : undefined} />}
                    <div className="mt-4 border-t border-line pt-3">
                      <p className="text-sm font-medium">Try an example</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {EXAMPLES.map((x) => <button key={x.label} type="button" className="btn" disabled={busy} onClick={() => type(x.text)}>{x.label}</button>)}
                      </div>
                    </div>
                  </form>
                </div>
                <div>
                  <section aria-labelledby="example-heading" className="card">
                    <h2 id="example-heading" className="text-lg font-semibold">New here?</h2>
                    <p className="mt-1 text-soft">Look around a finished project first: a clothing shop owner who wants a website.</p>
                    <button type="button" className="btn mt-3" disabled={busy} onClick={() => open(exampleProject())}>Open the example project</button>
                    <p className="mt-2 text-sm text-soft">Made with the basic keyword scan. Nothing is sent to our server.</p>
                  </section>

              <section aria-labelledby="saved-heading" className="card mt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 id="saved-heading" className="text-lg font-semibold">Your projects</h2>
                    <p className="text-sm text-soft">Saved in this browser only. Clearing site data removes them.</p>
                  </div>
                  <label className="btn focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-pen">
                    Import project file
                    <input type="file" accept="application/json,.json" className="sr-only" disabled={busy} onChange={importFile} />
                  </label>
                </div>
                {!saved.length && <p className="mt-4">No saved projects yet. Analyse a request to create one.</p>}
                <ul className="mt-2 divide-y divide-line">
                  {saved.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="font-medium wrap-break-word">{p.name}</p>
                        <p className="text-sm text-soft">Updated {new Date(p.updatedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className="btn" aria-label={`Open ${p.name}`} disabled={busy} onClick={() => open(p)}>Open</button>
                        <button type="button" className="btn" aria-label={`Delete ${p.name}`} disabled={busy} onClick={() => remove(p)}>Delete</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
                </div>
              </div>
            </>
          )}
        </main>

        <footer id="privacy" className="mt-10 scroll-mt-6 border-t border-line pt-6 text-sm text-soft">
          <div className="grid gap-6 md:grid-cols-3">
            <p><strong className="text-ink">Privacy.</strong> Analysing sends your text to our server and, for AI reviews, to an AI provider (Groq or Anthropic, depending on how this site is set up). BriefReady does not store or log it there. The AI provider may keep it for a limited time under its own policy, so remove confidential details first.</p>
            <p><strong className="text-ink">Saved projects.</strong> Drafts stay in this browser, unencrypted. Anyone who can use this browser profile can read them. Delete a project here when you no longer need it.</p>
            <p><strong className="text-ink">Limits.</strong> A checked quote proves the words are in the message, not that they were understood correctly. Read every draft before you share it.</p>
          </div>
          <p className="mt-6"><a href="https://github.com/Yash-kitcoek/BriefReady" className="underline underline-offset-2">Source code on GitHub</a></p>
        </footer>
      </div>
      {project && <pre className="hidden font-sans whitespace-pre-wrap print:block">{fullText(project)}</pre>}
      <Toaster />
    </>
  );
}
