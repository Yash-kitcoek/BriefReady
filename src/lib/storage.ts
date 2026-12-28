import { withProperName, withSuggestions } from "./project";
import { ProjectSchema, SettingsSchema, type Project, type Settings } from "./types";

// Each project has its own key, so two open tabs cannot erase each other's projects.
const PREFIX = "briefready:project:";
const SETTINGS = "briefready:settings";
const INPUT = "briefready:input";

function parse(raw: string | null): Project | null {
  try {
    const json = JSON.parse(raw ?? "");
    const project = withProperName(ProjectSchema.parse(json));
    return json.draft.boundaries ? project : withSuggestions(project);
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses, for example in private mode or when storage is full. */
function attempt(action: () => void) {
  try {
    action();
    return true;
  } catch {
    return false;
  }
}

/** Projects the browser refused to save. Moving between pages must not lose them. */
const unsaved = new Map<string, Project>();

export const CHANGED = "briefready:changed";
const announce = () => window.dispatchEvent(new Event(CHANGED));

export function saveProject(project: Project) {
  const ok = attempt(() => localStorage.setItem(PREFIX + project.id, JSON.stringify(project)));
  if (ok) unsaved.delete(project.id);
  else unsaved.set(project.id, project);
  announce();
  return ok;
}

export function listProjects(): Project[] {
  const projects = [...unsaved.values()];
  attempt(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      const project = key.startsWith(PREFIX) && !unsaved.has(key.slice(PREFIX.length)) && parse(localStorage.getItem(key));
      if (project) projects.push(project);
    }
  });
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function loadProject(id: string): Project | null {
  let project = unsaved.get(id) ?? null;
  if (!project) attempt(() => { project = parse(localStorage.getItem(PREFIX + id)); });
  return project;
}

export function deleteProject(id: string) {
  unsaved.delete(id);
  attempt(() => localStorage.removeItem(PREFIX + id));
  announce();
}

export function loadSettings(): Settings {
  try {
    return SettingsSchema.parse(JSON.parse(localStorage.getItem(SETTINGS) ?? "{}"));
  } catch {
    return SettingsSchema.parse({});
  }
}
export function saveSettings(settings: Settings) {
  const ok = attempt(() => localStorage.setItem(SETTINGS, JSON.stringify(settings)));
  announce();
  return ok;
}

export function loadInput() {
  let text = "";
  attempt(() => { text = localStorage.getItem(INPUT) ?? ""; });
  return text;
}
export const saveInput = (text: string) => attempt(() => (text ? localStorage.setItem(INPUT, text) : localStorage.removeItem(INPUT)));

export const parseProjectFile = parse;
