"use client";

import { saveSettings } from "@/lib/storage";
import type { Settings } from "@/lib/types";
import { CURRENCIES, NumberField } from "./estimate-tab";
import { Privacy } from "./new-project";
import { discard, downloadProject, ImportButton } from "./project-list";
import { PageTitle, Shell } from "./shell";
import { setTheme } from "./theme-toggle";
import { CardHeader, toast } from "./ui";
import { useSaved } from "./use-saved";
import { useEffect, useState } from "react";

export function SettingsPage() {
  const saved = useSaved();
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => { if (saved && !settings) setSettings(saved.settings); }, [saved, settings]);
  const projects = saved?.projects ?? [];

  function change(next: Settings) {
    setSettings(next);
    if (!saveSettings(next)) toast("This browser could not save your settings.");
  }
  const estimate = (part: Partial<Settings["estimate"]>) => change({ ...settings!, estimate: { ...settings!.estimate, ...part } });

  function deleteAll() {
    if (!confirm(`Delete all ${projects.length} projects from this browser? This cannot be undone, and their open review links stop working. Download the ones you need first.`)) return;
    projects.forEach(discard);
    toast("All projects deleted.");
  }

  return (
    <Shell>
      <PageTitle title="Settings" note="Saved in this browser as you change them. There is no account." />
      {settings && (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          <section aria-labelledby="you-heading" className="card">
            <CardHeader id="you-heading" title="You" note="Your name is shown only here in the app." />
            <label className="mt-4 block text-sm"><span className="font-medium">Your name</span><input className="field mt-1 text-base" maxLength={60} autoComplete="name" value={settings.name} onChange={(e) => change({ ...settings, name: e.target.value })} /></label>
            <p className="mt-5 text-sm font-medium">Colours</p>
            <div className="mt-1 flex gap-2">
              <button type="button" className="btn" onClick={() => setTheme(false)}>Light</button>
              <button type="button" className="btn" onClick={() => setTheme(true)}>Dark</button>
            </div>
          </section>
          <section aria-labelledby="defaults-heading" className="card">
            <CardHeader id="defaults-heading" title="Estimate defaults" note="Used when you start a new project. Projects you already have do not change." />
            <div className="mt-4 grid grid-cols-2 gap-4">
              <label className="block text-sm">
                <span className="font-medium">Currency</span>
                <select className="btn mt-1 min-h-11 w-full" value={settings.estimate.currency} onChange={(e) => estimate({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <NumberField label="Hourly rate" value={settings.estimate.rate} onChange={(rate) => estimate({ rate })} />
              <NumberField label="Buffer, %" value={settings.estimate.bufferPercent} onChange={(bufferPercent) => estimate({ bufferPercent })} />
              <NumberField label="Hours you work per day" value={settings.estimate.hoursPerDay} onChange={(hoursPerDay) => estimate({ hoursPerDay })} />
            </div>
          </section>
          <section aria-labelledby="data-heading" className="card lg:col-span-2">
            <CardHeader id="data-heading" title="Your data" note={`${projects.length} ${projects.length === 1 ? "project" : "projects"} in this browser. Clearing site data removes them, so download the ones you need.`} />
            <div className="mt-4 flex flex-wrap gap-2">
              <ImportButton />
              <button type="button" className="btn" disabled={!projects.length} onClick={() => projects.forEach(downloadProject)}>Download all projects</button>
              <button type="button" className="btn text-risk" disabled={!projects.length} onClick={deleteAll}>Delete all projects</button>
            </div>
          </section>
        </div>
      )}
      <Privacy />
    </Shell>
  );
}
