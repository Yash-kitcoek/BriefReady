"use client";

import { useEffect, useState } from "react";
import { fingerprints, matchPrint, shortPrint } from "@/lib/fingerprint";
import { history, historyText } from "@/lib/history";
import type { Project } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { CardHeader } from "./ui";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" }) : "Date not recorded");

export function HistoryTab({ project }: { project: Project }) {
  return (
    <>
      <section aria-labelledby="timeline-heading" className="card">
        <CardHeader id="timeline-heading" title="Project history" note="What was asked, agreed and changed, in order. It is a record for both sides, not legal proof.">
          <div className="flex flex-wrap gap-2">
            <CopyButton label="Copy history" text={historyText(project)} />
            <button type="button" className="btn btn-primary" onClick={() => print()}>Save report as PDF</button>
          </div>
        </CardHeader>
        <ol className="mt-6 border-l-2 border-line">
          {history(project).map((e, i) => (
            <li key={i} className="relative pb-6 pl-6 last:pb-0">
              <span aria-hidden className="absolute top-1.5 -left-[0.45rem] size-3 rounded-full bg-brand" />
              <h3 className="font-semibold">{e.title}</h3>
              <p className="text-sm text-soft">{when(e.at)}. By: {e.who}</p>
              {e.lines.length > 0 && <ul className="mt-1.5 space-y-0.5">{e.lines.map((l, n) => <li key={n} className="whitespace-pre-wrap wrap-anywhere">{l}</li>)}</ul>}
            </li>
          ))}
        </ol>
      </section>
      {project.baselines.length > 0 && <Fingerprints project={project} />}
    </>
  );
}

function Fingerprints({ project: { baselines } }: { project: Project }) {
  const [prints, setPrints] = useState<string[]>([]);
  const [text, setText] = useState("");
  useEffect(() => { fingerprints(baselines).then(setPrints); }, [baselines]);
  const result = text.trim() && prints.length ? matchPrint(text, prints) : null;

  return (
    <section aria-labelledby="prints-heading" className="card">
      <CardHeader id="prints-heading" title="Version fingerprints" note="A code worked out from each version's content (SHA-256). If one word of a version changes, its fingerprint and all later ones change too. Send it to the client with the scope, so you both hold a copy." />
      <ul className="mt-4 divide-y divide-line">
        {prints.map((print, i) => {
          const { version, fingerprint } = baselines[i];
          const changed = fingerprint !== undefined && fingerprint !== print;
          return (
            <li key={version} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
              <span className="font-medium">Version {version}</span>
              <code className="wrap-anywhere" title={print}>{shortPrint(print)}</code>
              <span className={`text-sm font-medium ${changed ? "text-risk" : fingerprint ? "text-confirmed" : "text-soft"}`}>{changed ? "! Changed after it was saved" : fingerprint ? "✓ Unchanged since it was saved" : "Saved before fingerprints existed"}</span>
            </li>
          );
        })}
      </ul>
      <label className="mt-4 block border-t border-line pt-4">
        <span className="font-medium">Check a fingerprint</span>
        <span className="block text-sm text-soft">Paste one, or a whole old message that contains one, to see which version it belongs to.</span>
        <input className="field mt-2" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p role="status" className={`mt-2 font-medium empty:hidden ${typeof result === "number" ? "text-confirmed" : "text-risk"}`}>
        {typeof result === "number" && `✓ This is version ${baselines[result].version}, saved ${when(baselines[result].createdAt)}.`}
        {result === "none" && "! This matches no version in this project."}
        {result === "no fingerprint" && "No fingerprint found in this text."}
      </p>
    </section>
  );
}
