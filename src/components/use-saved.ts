"use client";

import { useEffect, useState } from "react";
import { CHANGED, listProjects, loadSettings } from "@/lib/storage";
import type { Project, Settings } from "@/lib/types";

/** Projects and settings in this browser, kept up to date. Null until the page is interactive, because the server cannot see them. */
export function useSaved() {
  const [saved, setSaved] = useState<{ projects: Project[]; settings: Settings } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const read = () => setSaved({ projects: listProjects(), settings: loadSettings() });
    // Every keystroke in a project saves it, so wait for a pause.
    const later = () => { clearTimeout(timer); timer = setTimeout(read, 300); };
    read();
    window.addEventListener(CHANGED, later);
    window.addEventListener("storage", later);
    return () => { clearTimeout(timer); window.removeEventListener(CHANGED, later); window.removeEventListener("storage", later); };
  }, []);
  return saved;
}
