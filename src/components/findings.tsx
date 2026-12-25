"use client";

import { useState } from "react";
import { segmentRequest } from "@/lib/review";
import { CATEGORY_LABELS, type Category, type Finding, type Status } from "@/lib/types";

const STATUS: Record<Status, { label: string; icon: string; hint: string; text: string; bar: string }> = {
  confirmed: { label: "Confirmed", icon: "✓", hint: "The request says this directly.", text: "text-confirmed", bar: "border-l-confirmed" },
  unclear: { label: "Unclear", icon: "?", hint: "Mentioned, but open to interpretation.", text: "text-unclear", bar: "border-l-unclear" },
  missing: { label: "Missing", icon: "–", hint: "The request does not answer this.", text: "text-soft", bar: "border-l-soft" },
};
const STATUSES = Object.keys(STATUS) as Status[];

const MARK = { confirmed: "bg-confirmed-mark", unclear: "bg-unclear-mark" };

export function OriginalRequest({ text, findings, activeId }: { text: string; findings: Finding[]; activeId: string | null }) {
  const segments = segmentRequest(text, findings);
  const firstActive = segments.findIndex((s) => activeId && s.findingIds.includes(activeId));
  return (
    <section aria-labelledby="original-heading" className="card lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <h2 id="original-heading" className="text-lg font-semibold">Original request</h2>
      <p className="mt-1 text-sm text-soft">
        <mark className="bg-confirmed-mark px-1 text-ink">Green</mark> is confirmed,{" "}
        <mark className="bg-unclear-mark px-1 text-ink">amber</mark> is unclear.
      </p>
      <p className="mt-4 font-serif text-lg leading-relaxed whitespace-pre-wrap wrap-break-word">
        {segments.map((s, i) => {
          if (!s.status) return s.text;
          const active = !!activeId && s.findingIds.includes(activeId);
          return (
            <mark
              key={i}
              id={i === firstActive ? "active-evidence" : undefined}
              data-active={active || undefined}
              className={`${MARK[s.status]} text-ink ${active ? "underline decoration-pen decoration-3 underline-offset-4" : ""}`}
            >
              {s.text}
            </mark>
          );
        })}
      </p>
    </section>
  );
}

export function Findings({ findings, activeId, onSelect }: { findings: Finding[]; activeId: string | null; onSelect: (id: string) => void }) {
  const [status, setStatus] = useState<Status | "all">("all");
  const [category, setCategory] = useState<Category | "all">("all");
  const categories = [...new Set(findings.map((f) => f.category))];

  return (
    <section aria-labelledby="findings-heading" className="card">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="findings-heading" className="text-lg font-semibold">Findings</h2>
        <div className="no-print flex flex-wrap gap-3 text-sm">
          <label className="flex items-center gap-2">
            Status
            <select className="btn" value={status} onChange={(e) => setStatus(e.target.value as Status | "all")}>
              <option value="all">All</option>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2">
            Category
            <select className="btn" value={category} onChange={(e) => setCategory(e.target.value as Category | "all")}>
              <option value="all">All</option>
              {categories.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
            </select>
          </label>
        </div>
      </div>

      {STATUSES.filter((s) => status === "all" || s === status).map((s) => {
        const items = findings.filter((f) => f.status === s && (category === "all" || f.category === category));
        return (
          <div key={s} className="mt-6">
            <h3 className={`font-semibold ${STATUS[s].text}`}>
              <span aria-hidden>{STATUS[s].icon}</span> {STATUS[s].label} ({items.length})
            </h3>
            <p className="text-sm text-soft">{STATUS[s].hint}</p>
            {!items.length && <p className="mt-3 text-sm">No items in this section.</p>}
            <ul className="mt-3 space-y-3">
              {items.map((f) => (
                <li key={f.id} className={`rounded-md border border-l-4 border-line p-3.5 ${STATUS[s].bar} ${activeId === f.id ? "bg-desk" : ""}`}>
                  <p className="text-sm text-soft">
                    <span className={`font-medium ${STATUS[s].text}`}>{STATUS[s].label}</span>, {CATEGORY_LABELS[f.category].toLowerCase()}
                  </p>
                  <h4 className="font-medium">{f.title}</h4>
                  <p className="mt-1 text-sm">{f.detail}</p>
                  {f.evidenceQuote && (
                    <>
                      <blockquote className="mt-2 font-serif whitespace-pre-wrap wrap-break-word">“{f.evidenceQuote}”</blockquote>
                      <button
                        type="button"
                        className="no-print mt-1 min-h-8 cursor-pointer text-sm font-medium text-pen underline underline-offset-2"
                        aria-pressed={activeId === f.id}
                        aria-label={`Show in request: ${f.title}`}
                        onClick={() => onSelect(f.id)}
                      >
                        Show in request
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
