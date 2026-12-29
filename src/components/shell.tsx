"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { waitingChanges } from "@/lib/status";
import { syncAnswers } from "@/lib/sync";
import { Icon, type IconName } from "./icons";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Menu, toast } from "./ui";
import { useSaved } from "./use-saved";

const PAGES: { href: string; label: string; icon: IconName }[] = [
  { href: "/app", label: "Dashboard", icon: "dashboard" },
  { href: "/app/new", label: "New project", icon: "plus" },
  { href: "/app/scopes", label: "Saved scopes", icon: "file" },
  { href: "/app/settings", label: "Settings", icon: "settings" },
];

const CHECK_EVERY = 20_000;
/** While a page is visible, asks for client answers. Nothing is sent when no live link is open. */
function useClientAnswers() {
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      // Offline or an interrupted request: the next round tries again.
      const arrived = await syncAnswers().catch(() => []);
      busy = false;
      const last = arrived.at(-1);
      if (last) toast(`${last.reply.name} ${last.reply.decision === "approved" ? "approved" : "asked for changes to"} “${last.project}”.`);
    };
    check();
    const timer = setInterval(check, CHECK_EVERY);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, []);
}

/** The frame around every app page. `sections` are the parts of the open project. */
export function Shell({ children, sections }: { children: ReactNode; sections?: ReactNode }) {
  const path = usePathname();
  const saved = useSaved();
  useClientAnswers();
  const unread = (saved?.projects ?? []).flatMap((project) => project.responses.filter((r) => r.unread).map((reply) => ({ project, reply })));
  const waiting = (saved?.projects ?? []).map((project) => ({ project, count: waitingChanges(project).length })).filter((w) => w.count);
  const alerts = waiting.length + unread.length;
  const name = saved?.settings.name.trim();

  return (
    <div className="print:hidden">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 backdrop-blur-sm sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Menu label={alerts ? `Notifications: ${alerts} waiting` : "Notifications: none"} trigger={
            <span className="relative -mx-1"><Icon name="bell" />{alerts > 0 && <span className="absolute -top-2 -right-2 grid min-w-4.5 place-items-center rounded-full bg-risk px-1 text-xs font-bold text-paper">{alerts}</span>}</span>
          }>
            {unread.map(({ project, reply }) => (
              <Link key={project.id + reply.respondedAt} href={`/app/project?id=${project.id}&tab=client`} className="menu-item block py-2">
                {reply.name} {reply.decision === "approved" ? "approved the brief" : "asked for changes"}<span className="block font-normal text-soft">{project.name}</span>
              </Link>
            ))}
            {waiting.map(({ project, count }) => (
              <Link key={project.id} href={`/app/project?id=${project.id}&tab=scope`} className="menu-item block py-2">
                {project.name}<span className="block font-normal text-soft">{count} scope {count === 1 ? "change" : "changes"} waiting for a decision</span>
              </Link>
            ))}
            {!alerts && <p className="p-3 text-sm text-soft">Nothing is waiting for you. Client answers and requests outside an agreed scope show up here.</p>}
          </Menu>
          <Link href="/app/settings" aria-label="Your settings" className="grid size-10 place-items-center rounded-full bg-tint font-bold text-pen">{name ? name[0].toUpperCase() : <Icon name="people" />}</Link>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        <aside className="z-20 border-line bg-paper max-lg:sticky max-lg:top-16 lg:sticky lg:top-16 lg:flex lg:h-[calc(100dvh-4rem)] lg:flex-col lg:gap-5 lg:overflow-y-auto lg:border-r lg:p-4">
          <nav aria-label="App" className="grid border-line bg-paper max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:grid-cols-4 max-lg:border-t max-lg:p-1.5 lg:gap-1">
            {PAGES.map((p) => {
              const here = path === p.href;
              return (
                <Link key={p.href} href={p.href} aria-current={here ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-1 max-lg:py-1 max-lg:text-xs ${here ? "bg-tint text-pen" : "text-soft hover:bg-tint hover:text-ink"}`}>
                  <Icon name={p.icon} />{p.label}
                </Link>
              );
            })}
          </nav>
          {sections && (
            <div className="border-line max-lg:border-b max-lg:px-3 max-lg:py-1 lg:border-t lg:pt-4">
              <p className="px-3 pb-1 text-xs font-semibold text-soft max-lg:hidden">In this project</p>
              {sections}
            </div>
          )}
          {!sections && (
            <div className="rounded-2xl bg-tint p-4 text-center max-lg:hidden">
              <Icon name="message" className="mx-auto size-8 text-pen" />
              <p className="mt-2 font-bold">New client message?</p>
              <p className="mt-1 text-sm text-soft">Check it against the agreed scope before you start extra work.</p>
              <Link href="/app/scopes" className="btn btn-primary mt-3 w-full">Check a message</Link>
            </div>
          )}
          <Link href="/app/settings" className="mt-auto flex items-center gap-3 rounded-xl p-2 text-sm hover:bg-tint max-lg:hidden">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-tint font-bold text-pen">{name ? name[0].toUpperCase() : <Icon name="people" />}</span>
            <span className="min-w-0"><span className="block truncate font-semibold">{name || "Add your name"}</span><span className="text-soft">Saved in this browser</span></span>
          </Link>
        </aside>
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-12">{children}</main>
      </div>
    </div>
  );
}

export const PageTitle = ({ title, note, children }: { title: string; note: string; children?: ReactNode }) => (
  <div className="flex flex-wrap items-start justify-between gap-4">
    <div>
      <h1 className="text-[clamp(1.6rem,1.3rem+1.2vw,2.2rem)] leading-tight font-bold tracking-tight text-balance">{title}</h1>
      <p className="mt-1 text-soft">{note}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </div>
);
