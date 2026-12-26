"use client";

import { useEffect, useState, type RefObject } from "react";
import { fullText } from "@/lib/export";
import type { Project } from "@/lib/types";
import { ClientTab, type Update } from "./client-tab";
import { CopyButton } from "./copy-button";
import { BriefEditor, ChecklistEditor } from "./draft";
import { EstimateTab } from "./estimate-tab";
import { Findings, OriginalRequest } from "./findings";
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

  useEffect(() => {
    if (tab === "evidence") document.getElementById("active-evidence")?.scrollIntoView({ block: "center" });
  }, [activeId, tab]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h1 ref={heading} tabIndex={-1} className="sr-only">Project: {project.name}</h1>
          <input className="w-full rounded-md border border-transparent bg-transparent font-serif text-3xl hover:border-line focus:bg-paper" aria-label="Project name" value={project.name} onChange={(e) => update((p) => ({ ...p, name: e.target.value }))} />
          <p className="text-sm text-soft">{project.isExample && "Example project. "}{saveFailed ? "" : "Saved in this browser."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton label="Copy all" text={fullText(project)} />
          <button type="button" className="btn" onClick={() => download(fullText(project), "briefready-draft.md", "text/markdown")}>Download Markdown</button>
          <button type="button" className="btn" onClick={() => print()}>Print or PDF</button>
          <details className="relative">
            <summary className="btn list-none">More</summary>
            <div className="absolute right-0 z-10 mt-1 grid w-56 gap-1 rounded-md border border-line bg-paper p-2 shadow-lg max-sm:right-auto max-sm:left-0">
              <button type="button" className="btn" disabled={loading} onClick={onRegenerate}>Regenerate analysis</button>
              <button type="button" className="btn" onClick={() => download(JSON.stringify(project, null, 2), "briefready-project.json", "application/json")}>Download project file</button>
              <button type="button" className="btn text-risk" disabled={loading} onClick={onDelete}>Delete project</button>
            </div>
          </details>
        </div>
      </div>

      {saveFailed && <ErrorNotice message="This browser could not save the project. Download the project file so you do not lose your work." />}
      {review.mode === "basic" && (
        <p className="notice">
          <strong>Basic scan, not a full analysis.</strong> {project.isExample ? "This example" : "AI is off or its limit is used up, so this"} uses keyword rules. It can miss points and misread context, so check every line against the request.
        </p>
      )}
      {review.needsReview.length > 0 && (
        <p className="notice"><strong>Needs human review.</strong> These points were left out, because their quote is not in the request or comes from a sentence that gives orders to an AI: {review.needsReview.join("; ")}.</p>
      )}
      {loading && <Working>Reading the request again...</Working>}
      {error && <ErrorNotice message={error} onRetry={onRegenerate} />}

      <Tabs label="Project sections" tabs={[...TABS]} active={tab} onChange={setTab}>
        {tab === "overview" && <Overview findings={review.findings} onShow={(id) => { setActiveId(id); setTab("evidence"); }} onWrite={() => setTab("client")} />}
        {tab === "evidence" && (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <OriginalRequest text={project.originalRequest} findings={review.findings} activeId={activeId} />
            <Findings findings={review.findings} activeId={activeId} onSelect={setActiveId} />
          </div>
        )}
        {tab === "brief" && (
          <>
            <BriefEditor brief={draft.brief} findings={review.findings} onChange={(brief) => update((p) => ({ ...p, draft: { ...p.draft, brief } }))} />
            <ChecklistEditor items={draft.checklist} onChange={(checklist) => update((p) => ({ ...p, draft: { ...p.draft, checklist } }))} />
          </>
        )}
        {tab === "client" && <ClientTab project={project} update={update} />}
        {tab === "scope" && <ScopeTab project={project} update={update} />}
        {tab === "estimate" && <EstimateTab project={project} update={update} />}
      </Tabs>
    </div>
  );
}
