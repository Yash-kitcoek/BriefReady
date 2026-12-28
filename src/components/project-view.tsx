"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { fullText } from "@/lib/export";
import { scoreScope } from "@/lib/score";
import type { Project } from "@/lib/types";
import { ClientTab, type Update } from "./client-tab";
import { CopyButton } from "./copy-button";
import { BoundariesEditor } from "./boundaries";
import { BriefEditor, ChecklistEditor } from "./draft";
import { EstimateTab } from "./estimate-tab";
import { Evidence, STATUS, STATUSES } from "./findings";
import { Overview } from "./overview";
import { ScopeTab } from "./scope-tab";
import { ErrorNotice, Tabs, Working } from "./ui";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "evidence", label: "Evidence" },
  { key: "brief", label: "Brief" },
  { key: "client", label: "Client" },
  { key: "scope", label: "Scope changes" },
  { key: "estimate", label: "Estimate" },
] as const;
type Tab = (typeof TABS)[number]["key"];

function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

export function ProjectView({ project, update, heading, saveFailed, loading, error, onRegenerate, onDelete }: {
  project: Project; update: Update; heading: RefObject<HTMLHeadingElement | null>; saveFailed: boolean; loading: boolean;
  error: string | null; onRegenerate: () => void; onDelete: () => void;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [activeId, setActiveId] = useState<string | null>(null);
  const { review, draft } = project;
  const { score } = scoreScope(review.findings);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    // Close the menu on a click outside it or on one of its items.
    const close = (e: Event) => { if (menu.current && !menu.current.querySelector("summary")!.contains(e.target as Node)) menu.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  useEffect(() => {
    if (tab === "evidence") (document.getElementById("active-evidence") ?? document.getElementById("finding-detail"))?.scrollIntoView({ block: "nearest" });
  }, [activeId, tab]);

  return (
    <div className="space-y-5">
      <section aria-label="Project" className="card">
        <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h1 ref={heading} tabIndex={-1} className="sr-only">Project: {project.name}</h1>
            {/* A textarea, so a long name wraps instead of being cut off. */}
            <textarea
              rows={1}
              className="-mx-2 block field-sizing-content w-[calc(100%+1rem)] resize-none rounded-lg border border-transparent bg-transparent px-2 font-serif text-[clamp(1.7rem,1.3rem+1.3vw,2.4rem)] leading-tight hover:border-line"
              aria-label="Project name"
              value={project.name}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
              onChange={(e) => update((p) => ({ ...p, name: e.target.value.replace(/\n/g, " ") }))}
            />
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-soft">
              <li><strong className="text-ink">{score}</strong>/100 clarity</li>
              {STATUSES.map((s) => <li key={s}><strong className={STATUS[s].text}>{review.findings.filter((f) => f.status === s).length}</strong> {STATUS[s].label.toLowerCase()}</li>)}
              {project.isExample && <li>Example project</li>}
              {!saveFailed && <li>Saved in this browser</li>}
            </ul>
          </div>
          <div className="relative flex flex-wrap items-center gap-2">
            <CopyButton label="Copy all" text={fullText(project)} />
            <button type="button" className="btn" onClick={() => download(fullText(project), "briefready-draft.md", "text/markdown")}>Download Markdown</button>
            <details ref={menu} className="lg:relative">
              <summary className="btn list-none">More</summary>
              <div className="absolute right-0 z-10 mt-2 grid w-60 rounded-xl border border-line bg-paper p-1.5 shadow-float max-lg:top-full max-lg:right-auto max-lg:left-0">
                <button type="button" className="menu-item" onClick={() => print()}>Print or save as PDF</button>
                <button type="button" className="menu-item" onClick={() => download(JSON.stringify(project, null, 2), "briefready-project.json", "application/json")}>Download project file</button>
                <button type="button" className="menu-item" disabled={loading} onClick={onRegenerate}>Regenerate analysis</button>
                <button type="button" className="menu-item text-risk" disabled={loading} onClick={onDelete}>Delete project</button>
              </div>
            </details>
          </div>
        </div>

        {(review.mode === "basic" || review.needsReview.length > 0) && (
          <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm leading-relaxed">
            {review.mode === "basic" && (
              <p><strong className="rounded-sm bg-unclear-mark px-1.5 py-0.5">Basic scan, not a full analysis.</strong> {project.isExample ? "This example" : "AI is off or its limit is used up, so this"} uses keyword rules. It can miss points and misread context, so check every line against the request.</p>
            )}
            {review.needsReview.length > 0 && (
              <p><strong className="rounded-sm bg-unclear-mark px-1.5 py-0.5">Left out, please check: {review.needsReview.join(", ")}.</strong> The quote is not in the request, or it comes from a sentence that gives orders to an AI.</p>
            )}
          </div>
        )}
      </section>

      {saveFailed && <ErrorNotice message="This browser could not save the project. Download the project file so you do not lose your work." />}
      {loading && <Working>Reading the request again...</Working>}
      {error && <ErrorNotice message={error} onRetry={onRegenerate} />}

      <Tabs label="Project sections" tabs={[...TABS]} active={tab} onChange={setTab}>
        {tab === "overview" && <Overview project={project} update={update} onShow={(id) => { setActiveId(id); setTab("evidence"); }} onGo={setTab} />}
        {tab === "evidence" && <Evidence text={project.originalRequest} findings={review.findings} activeId={activeId} onSelect={setActiveId} />}
        {tab === "brief" && (
          <>
            <BriefEditor brief={draft.brief} findings={review.findings} onChange={(brief) => update((p) => ({ ...p, draft: { ...p.draft, brief } }))} />
            <ChecklistEditor items={draft.checklist} onChange={(checklist) => update((p) => ({ ...p, draft: { ...p.draft, checklist } }))} />
            <BoundariesEditor items={draft.boundaries} onChange={(boundaries) => update((p) => ({ ...p, draft: { ...p.draft, boundaries } }))} />
          </>
        )}
        {tab === "client" && <ClientTab project={project} update={update} />}
        {tab === "scope" && <ScopeTab project={project} update={update} />}
        {tab === "estimate" && <EstimateTab project={project} update={update} />}
      </Tabs>
    </div>
  );
}
