"use client";

import Link from "next/link";
import { useEffect, useState, type RefObject } from "react";
import { fullText } from "@/lib/export";
import { scoreScope } from "@/lib/score";
import type { Project } from "@/lib/types";
import { ClientTab, type Update } from "./client-tab";
import { CopyButton } from "./copy-button";
import { BoundariesEditor } from "./boundaries";
import { BriefEditor, ChecklistEditor } from "./draft";
import { EstimateTab } from "./estimate-tab";
import { Evidence } from "./findings";
import { HistoryTab } from "./history-tab";
import { Icon } from "./icons";
import { Overview } from "./overview";
import { download, downloadProject } from "./project-list";
import { ScopeTab } from "./scope-tab";
import { ErrorNotice, Menu, TabPanel, Working } from "./ui";

export const TABS = [
  { key: "overview", label: "Overview" },
  { key: "evidence", label: "Evidence" },
  { key: "brief", label: "Brief" },
  { key: "client", label: "Client" },
  { key: "scope", label: "Scope changes" },
  { key: "estimate", label: "Estimate" },
  { key: "history", label: "History" },
] as const;
export type Tab = (typeof TABS)[number]["key"];

export function ProjectView({ project, update, tab, onTab: setTab, heading, saveFailed, loading, error, onRegenerate, onDelete }: {
  project: Project; update: Update; tab: Tab; onTab: (tab: Tab) => void; heading: RefObject<HTMLHeadingElement | null>; saveFailed: boolean; loading: boolean;
  error: string | null; onRegenerate: () => void; onDelete: () => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const { review, draft } = project;
  const { score } = scoreScope(review.findings);

  useEffect(() => {
    if (tab === "evidence") (document.getElementById("active-evidence") ?? document.getElementById("finding-detail"))?.scrollIntoView({ block: "nearest" });
  }, [activeId, tab]);

  return (
    <div className="space-y-5">
      <Link href="/app" className="link inline-flex items-center gap-2 no-underline"><Icon name="back" className="size-4" /> Back to dashboard</Link>
      <section aria-label="Project" className="card">
        <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <h1 ref={heading} tabIndex={-1} className="sr-only">Project: {project.name}</h1>
            <p className="text-sm font-semibold text-pen">Project analysis</p>
            {/* A textarea, so a long name wraps instead of being cut off. */}
            <textarea
              rows={1}
              className="-mx-2 block field-sizing-content w-[calc(100%+1rem)] resize-none rounded-lg border border-transparent bg-transparent px-2 text-[clamp(1.5rem,1.2rem+1.1vw,2.1rem)] leading-tight font-bold tracking-tight hover:border-line"
              aria-label="Project name"
              value={project.name}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
              onChange={(e) => update((p) => ({ ...p, name: e.target.value.replace(/\n/g, " ") }))}
            />
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-soft">
              <li><strong className="text-ink">{score}</strong>/100 clarity</li>
              {project.isExample && <li>Example project</li>}
              {!saveFailed && <li>Saved in this browser</li>}
            </ul>
          </div>
          <div className="relative flex flex-wrap items-center gap-2">
            <CopyButton label="Copy all" text={fullText(project)} />
            <button type="button" className="btn" onClick={() => download(fullText(project), "briefready-draft.md", "text/markdown")}>Download Markdown</button>
            <Menu label="More actions" trigger="More" className="max-lg:static">
              <button type="button" className="menu-item" onClick={() => print()}>Print or save as PDF</button>
              <button type="button" className="menu-item" onClick={() => downloadProject(project)}>Download project file</button>
              <button type="button" className="menu-item" disabled={loading} onClick={onRegenerate}>Regenerate analysis</button>
              <button type="button" className="menu-item text-risk" disabled={loading} onClick={onDelete}>Delete project</button>
            </Menu>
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

      <TabPanel active={tab}>
        {tab === "overview" && <Overview project={project} update={update} onShow={(id) => { setActiveId(id); setTab("evidence"); }} onGo={setTab} />}
        {tab === "evidence" && <Evidence text={project.originalRequest} messages={project.messages} findings={review.findings} activeId={activeId} onSelect={setActiveId} />}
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
        {tab === "history" && <HistoryTab project={project} />}
      </TabPanel>
    </div>
  );
}
