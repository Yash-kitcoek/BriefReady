"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

const TOAST = "briefready:toast";
export const toast = (message: string) => window.dispatchEvent(new CustomEvent(TOAST, { detail: message }));

export function Toaster() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(""), 4000);
    };
    window.addEventListener(TOAST, show);
    return () => { window.removeEventListener(TOAST, show); clearTimeout(timer); };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex max-lg:bottom-24 justify-center print:hidden">
      {message && <p className="rounded-xl bg-brand px-4 py-3 text-sm font-medium text-white shadow-float">{message}</p>}
    </div>
  );
}

type TabItem<T extends string> = { key: T; label: string };
type TabListProps<T extends string> = { tabs: TabItem<T>[]; active: T; onChange: (key: T) => void; label: string };

/** `side` is a column in the sidebar on wide screens and a row that scrolls sideways on small ones. Both arrow directions work, so the keys suit either. */
export function TabList<T extends string>({ tabs, active, onChange, label, side }: TabListProps<T> & { side?: boolean }) {
  const list = useRef<HTMLDivElement>(null);

  function pick(i: number) {
    onChange(tabs[i].key);
    list.current!.children[i].scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function onKeyDown(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.key === active);
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = (next + tabs.length) % tabs.length;
    pick(target);
    (list.current!.children[target] as HTMLElement).focus();
  }

  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className={side ? "flex gap-1 overflow-x-auto p-1 lg:flex-col lg:overflow-visible" : "flex w-fit flex-wrap gap-1 rounded-2xl border border-line bg-paper p-1.5 shadow-card"}>
      {tabs.map((t, i) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          id={`tab-${t.key}`}
          aria-selected={active === t.key}
          aria-controls="tab-panel"
          tabIndex={active === t.key ? 0 : -1}
          onClick={() => pick(i)}
          className={`min-h-11 shrink-0 cursor-pointer rounded-xl px-3.5 text-sm font-semibold transition-colors duration-200 sm:px-4 ${side ? "lg:min-h-10 lg:text-left" : ""} ${active === t.key ? "bg-brand text-white" : "text-soft hover:bg-tint hover:text-ink"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const TabPanel = ({ active, children }: { active: string; children: ReactNode }) => (
  <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${active}`} className="min-w-0"><div key={active} className="panel-in space-y-5">{children}</div></div>
);

/** A button that opens a small list. Closes on a click anywhere else, on an item, or with Escape. */
export function Menu({ label, trigger, children, className = "" }: { label: string; trigger: ReactNode; children: ReactNode; className?: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => { if (menu.current && !menu.current.querySelector("summary")!.contains(e.target as Node)) menu.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <details ref={menu} className={`relative ${className}`} onKeyDown={(e) => { if (e.key === "Escape" && menu.current!.open) { menu.current!.open = false; menu.current!.querySelector("summary")!.focus(); } }}>
      <summary className="btn list-none [&::-webkit-details-marker]:hidden" aria-label={label}>{trigger}</summary>
      <div className="absolute right-0 z-30 mt-2 grid w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-paper p-1.5 shadow-float">{children}</div>
    </details>
  );
}

export function CardHeader({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="max-w-2xl">
        <h2 id={id} className="text-lg font-semibold">{title}</h2>
        {note && <p className="text-sm text-soft">{note}</p>}
      </div>
      {children}
    </div>
  );
}

/** Announced once when it appears; the counter is only visual, so it is not read out every second. */
export function Working({ children }: { children: ReactNode }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="mt-4 rounded-md bg-desk p-3 text-sm">
      <p role="status">{children}</p>
      <p aria-hidden className="mt-1 text-soft">{seconds} s. An AI review can take up to a minute.</p>
    </div>
  );
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-risk bg-risk-mark/40 p-3 text-risk">
      <p>{message}</p>
      {onRetry && <button type="button" className="btn text-ink" onClick={onRetry}>Try again</button>}
    </div>
  );
}
