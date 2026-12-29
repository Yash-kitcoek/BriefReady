"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fullText } from "@/lib/export";
import { exampleProject, isEdited, withNewReview } from "@/lib/project";
import { listProjects, loadProject, saveProject } from "@/lib/storage";
import { SYNCED } from "@/lib/sync";
import type { Project } from "@/lib/types";
import { confirmDelete } from "./project-list";
import { ProjectView, TABS, type Tab } from "./project-view";
import { Report } from "./report";
import { Shell } from "./shell";
import { TabList, toast } from "./ui";
import { useAnalysis } from "./use-analysis";

/** The project and its open section are both in the address, so a refresh or a bookmark comes back to the same place. */
export function ProjectPage() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const tab = TABS.find((t) => t.key === params.get("tab"))?.key ?? "overview";
  const [project, setProject] = useState<Project | null>(null);
  const [missing, setMissing] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const { loading, error, analyse } = useAnalysis();
  const heading = useRef<HTMLHeadingElement>(null);

  // Browser storage is not available while the page is rendered on the server.
  useEffect(() => {
    if (id === "example") {
      const example = listProjects().find((p) => p.isExample) ?? exampleProject();
      saveProject(example);
      router.replace(`/app/project?id=${example.id}`);
      return;
    }
    const found = loadProject(id);
    setProject(found);
    setMissing(!found);
    setSaveFailed(!!found && !saveProject(found));
  }, [id, router]);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [project?.id]);
  // A client's answer, or an edit in another tab, was saved outside this page.
  useEffect(() => {
    const reload = () => { const latest = loadProject(id); if (latest) setProject((p) => (p?.id === latest.id && p.updatedAt !== latest.updatedAt ? latest : p)); };
    window.addEventListener(SYNCED, reload);
    window.addEventListener("storage", reload);
    return () => { window.removeEventListener(SYNCED, reload); window.removeEventListener("storage", reload); };
  }, [id]);

  function show(next: Tab) {
    history.replaceState(null, "", `?id=${id}&tab=${next}`);
    scrollTo({ top: 0, behavior: "instant" });
  }

  if (missing) return (
    <Shell>
      <h1 className="text-2xl font-bold">This project is not in this browser</h1>
      <p className="mt-2 text-soft">It may have been deleted, or saved in another browser. If you downloaded its project file, import that on the dashboard.</p>
      <Link href="/app" className="btn btn-primary mt-4">Go to the dashboard</Link>
    </Shell>
  );
  if (!project || project.id !== id) return <Shell>{null}</Shell>;

  // Next.js keeps this page alive after you leave it, so saving in an effect could bring back a deleted project.
  // Each edit starts from the saved copy of its own project: a slow reply cannot land in another one.
  const { id: own } = project;
  function update(change: (p: Project) => Project) {
    const current = loadProject(own);
    if (!current) return toast("This project was deleted, so the change was not saved.");
    const next = { ...change(current), updatedAt: new Date().toISOString() };
    const failed = !saveProject(next);
    setProject((p) => (p?.id === own ? next : p));
    setSaveFailed(failed);
  }

  function regenerate() {
    if (!project) return;
    if (isEdited(project) && !confirm("Regenerating replaces the brief, assumptions, checklist, questions and message, including your edits, corrections and settled points. Saved scope versions stay. Continue?")) return;
    analyse(project, (r) => {
      update((p) => withNewReview(p, r.review));
      toast("New analysis ready.");
    });
  }

  return (
    <>
      <Shell sections={<TabList side label="Project sections" tabs={[...TABS]} active={tab} onChange={show} />}>
        <ProjectView
          key={project.id}
          project={project} update={update} tab={tab} onTab={show} heading={heading} saveFailed={saveFailed} loading={loading}
          error={error} onRegenerate={regenerate} onDelete={() => { if (confirmDelete(project)) router.push("/app"); }}
        />
      </Shell>
      <Report text={fullText(project)} />
    </>
  );
}
