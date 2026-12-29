"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { cancelShare, isOpen } from "@/lib/share";
import { ago, agreedDate, projectKind, projectStatus, waitingChanges } from "@/lib/status";
import { deleteProject, parseProjectFile, saveProject } from "@/lib/storage";
import type { Template } from "@/lib/templates";
import type { Project } from "@/lib/types";
import { Icon, type IconName } from "./icons";
import { Mascot } from "./mascot";
import { PageTitle, Shell } from "./shell";
import { Menu, toast } from "./ui";
import { useSaved } from "./use-saved";

const KIND_ICON: Record<Template, IconName> = { website: "globe", ecommerce: "cart", app: "phone", design: "pen" };
const TONE = { confirmed: "bg-confirmed-mark text-confirmed", unclear: "bg-unclear-mark text-unclear", open: "bg-tint text-pen" };
const urlOf = (p: Project, tab?: string) => `/app/project?id=${p.id}${tab ? `&tab=${tab}` : ""}`;

export function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}
export const downloadProject = (p: Project) => download(JSON.stringify(p, null, 2), "briefready-project.json", "application/json");

/** Deletes the project and stops its review links, which nobody could cancel afterwards. */
export function discard(p: Project) {
  for (const s of p.shares) if (s.live && isOpen(s)) cancelShare(s, true).catch(() => {}); // The link still expires by itself.
  deleteProject(p.id);
}

/** Asks first, because there is no copy anywhere else. */
export function confirmDelete(p: Project) {
  const links = p.shares.some((s) => s.live && isOpen(s)) ? " Its open review links stop working too." : "";
  if (!confirm(`Delete "${p.name}" from this browser? This cannot be undone.${links}`)) return false;
  discard(p);
  toast("Project deleted.");
  return true;
}

export function ImportButton() {
  const router = useRouter();
  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const imported = parseProjectFile(await file.text());
    if (!imported) return toast("This is not a BriefReady project file.");
    // A new id, so an import never overwrites a saved project.
    const project = { ...imported, id: crypto.randomUUID() };
    saveProject(project);
    router.push(urlOf(project));
  }
  return (
    <label className="btn focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-pen">
      Import project file
      <input type="file" accept="application/json,.json" className="sr-only" onChange={importFile} />
    </label>
  );
}

function Row({ project: p }: { project: Project }) {
  const status = projectStatus(p);
  const kind = projectKind(p);
  const date = agreedDate(p);
  return (
    <li className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-tint text-pen"><Icon name={kind ? KIND_ICON[kind] : "file"} className="size-6" /></span>
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold wrap-anywhere">{p.name}<span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[status.tone]}`}>{status.label}</span></h2>
        <p className="text-sm text-soft">Last updated: {ago(p.updatedAt)}{date && <> · Client’s date: {date}</>}</p>
      </div>
      <div className="flex gap-2">
        <Link href={urlOf(p)} aria-label={`View details: ${p.name}`} className="btn">View details <Icon name="arrow" className="size-4" /></Link>
        <Menu label={`More actions: ${p.name}`} trigger={<Icon name="dots" className="-mx-1 size-5" />}>
          <button type="button" className="menu-item" onClick={() => downloadProject(p)}>Download project file</button>
          <button type="button" className="menu-item text-risk" onClick={() => confirmDelete(p)}>Delete project</button>
        </Menu>
      </div>
    </li>
  );
}

function Empty({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="card mt-6 grid justify-items-center gap-3 py-10 text-center">
      <Mascot className="w-40" />
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="max-w-md text-soft">{note}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>
    </section>
  );
}

/** Looks only at messages the user has compared, and says so. */
function CreepBanner({ projects }: { projects: Project[] }) {
  const agreed = projects.filter((p) => p.baselines.length);
  if (!agreed.length) return null;
  const waiting = agreed.filter((p) => waitingChanges(p).length);
  const ok = !waiting.length;
  return (
    <section aria-label="Scope creep" className={`mt-6 flex flex-wrap items-center gap-4 rounded-2xl p-5 ${ok ? "bg-confirmed-mark" : "bg-unclear-mark"}`}>
      <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-full text-paper ${ok ? "bg-confirmed" : "bg-unclear"}`}><Icon name={ok ? "check" : "alert"} className="size-6" /></span>
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="font-semibold">{ok ? "No scope creep detected" : `${waiting.length} ${waiting.length === 1 ? "project has" : "projects have"} requests outside the agreed scope`}</h2>
        <p className="text-sm">{ok ? "No unapproved requests in the client messages you have checked." : "Decide on them before you start extra work."}</p>
      </div>
      <Link href={ok ? "/app/scopes" : urlOf(waiting[0], "scope")} className="btn">{ok ? "Check a message" : "Review the changes"}</Link>
    </section>
  );
}

const NewProject = () => <Link href="/app/new" className="btn btn-primary"><Icon name="plus" className="size-4" /> New project</Link>;

export function Dashboard() {
  const projects = useSaved()?.projects;
  const [wanted, setWanted] = useState("All");
  const statuses = Map.groupBy(projects ?? [], (p) => projectStatus(p).label);
  // The last project with the chosen status may have moved on.
  const filter = statuses.has(wanted) ? wanted : "All";
  return (
    <Shell>
      <PageTitle title="My project scopes" note="Keep track of all your projects and agreements."><ImportButton /><NewProject /></PageTitle>
      {projects?.length === 0 && (
        <Empty title="No projects yet" note="Paste a client message to see what is confirmed, what is unclear and what is missing.">
          <NewProject /><Link href="/app/project?id=example" className="btn">Open the example project</Link>
        </Empty>
      )}
      {projects && statuses.size > 1 && (
        <div role="group" aria-label="Filter by status" className="mt-6 flex flex-wrap gap-2">
          {[["All", projects] as const, ...statuses].map(([label, list]) => (
            <button key={label} type="button" aria-pressed={filter === label} onClick={() => setWanted(label)} className={`btn rounded-full ${filter === label ? "border-pen bg-tint text-pen" : ""}`}>{label} ({list.length})</button>
          ))}
        </div>
      )}
      {projects && projects.length > 0 && <ul className="mt-6 space-y-3">{(statuses.get(filter) ?? projects).map((p) => <Row key={p.id} project={p} />)}</ul>}
      {projects && <CreepBanner projects={projects} />}
      <p className="mt-6 text-sm text-soft">Projects are saved in this browser only. Clearing site data removes them.</p>
    </Shell>
  );
}

const COUNTS = [["included", "included"], ["excluded", "not included"], ["undecided", "undecided"]] as const;

export function SavedScopes() {
  const agreed = useSaved()?.projects.filter((p) => p.baselines.length);
  return (
    <Shell>
      <PageTitle title="Saved scopes" note="What you agreed with each client. Check every new message against it." />
      {agreed?.length === 0 && (
        <Empty title="No agreed scopes yet" note="Open a project, go to Scope changes and save what you agreed as version 1. It then appears here.">
          <Link href="/app" className="btn btn-primary">Go to the dashboard</Link>
        </Empty>
      )}
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {agreed?.map((p) => {
          const scope = p.baselines.at(-1)!;
          const waiting = waitingChanges(p).length;
          return (
            <li key={p.id} className="card flex flex-col gap-3">
              <div>
                <h2 className="font-semibold wrap-anywhere">{p.name}</h2>
                <p className="text-sm text-soft">Version {scope.version}, saved {ago(scope.createdAt)}</p>
              </div>
              <p className="flex flex-wrap gap-2 text-sm">
                {COUNTS.map(([kind, label]) => { const n = scope.items.filter((i) => i.kind === kind).length; return n > 0 && <span key={kind} className="rounded-full bg-tint px-2.5 py-0.5 font-medium">{n} {label}</span>; })}
              </p>
              <ul className="list-disc pl-5 text-sm text-soft">{scope.items.filter((i) => i.kind === "included").slice(0, 4).map((i) => <li key={i.id} className="wrap-anywhere">{i.title}</li>)}</ul>
              <Link href={urlOf(p, "scope")} aria-label={`${waiting ? "Review changes" : "Check a message"}: ${p.name}`} className={`btn mt-auto self-start ${waiting ? "border-unclear bg-unclear-mark" : ""}`}>{waiting ? `Review ${waiting} waiting ${waiting === 1 ? "change" : "changes"}` : "Check a message"}</Link>
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}
