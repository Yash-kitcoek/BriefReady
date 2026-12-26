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
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-10 flex justify-center print:hidden">
      {message && <p className="rounded-md bg-ink px-4 py-3 text-sm text-white shadow-lg">{message}</p>}
    </div>
  );
}

/** A sidebar on wide screens, a row above the content on small ones. Both arrow directions work, so it suits either. */
export function Tabs<T extends string>({ tabs, active, onChange, children, label, pill }: { tabs: { key: T; label: string }[]; active: T; onChange: (key: T) => void; children: ReactNode; label: string; pill?: boolean }) {
  const list = useRef<HTMLDivElement>(null);

  function onKeyDown(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.key === active);
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = (next + tabs.length) % tabs.length;
    onChange(tabs[target].key);
    (list.current!.children[target] as HTMLElement).focus();
  }

  return (
    <div className={pill ? "" : "grid items-start gap-5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-7"}>
      <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className={`flex flex-wrap gap-1 rounded-2xl border border-line bg-paper p-1.5 shadow-card ${pill ? "w-fit" : "lg:sticky lg:top-24 lg:flex-col"}`}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={active === t.key}
            aria-controls="tab-panel"
            tabIndex={active === t.key ? 0 : -1}
            onClick={() => onChange(t.key)}
            className={`min-h-11 cursor-pointer rounded-xl px-3.5 text-sm font-medium transition-colors duration-200 sm:px-4 sm:text-base ${pill ? "" : "lg:text-left"} ${active === t.key ? "bg-ink text-white" : "text-soft hover:bg-desk hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${active}`} className={`min-w-0 ${pill ? "mt-4" : ""}`}><div key={active} className="panel-in space-y-5">{children}</div></div>
    </div>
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
