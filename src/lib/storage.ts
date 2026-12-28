import { withProperName, withSuggestions } from "./project";
import { ProjectSchema, type Project } from "./types";

// Each project has its own key, so two open tabs cannot erase each other's projects.
const PREFIX = "briefready:project:";
const ACTIVE = "briefready:active";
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

export const saveProject = (project: Project) =>
  attempt(() => {
    localStorage.setItem(PREFIX + project.id, JSON.stringify(project));
    localStorage.setItem(ACTIVE, project.id);
  });

export function listProjects(): Project[] {
  const projects: Project[] = [];
  attempt(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      const project = key.startsWith(PREFIX) && parse(localStorage.getItem(key));
      if (project) projects.push(project);
    }
  });
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function loadActive(): Project | null {
  let project: Project | null = null;
  attempt(() => {
    const id = localStorage.getItem(ACTIVE);
    if (id) project = parse(localStorage.getItem(PREFIX + id));
  });
  return project;
}

export const clearActive = () => attempt(() => localStorage.removeItem(ACTIVE));
export const deleteProject = (id: string) => attempt(() => localStorage.removeItem(PREFIX + id));

export function loadInput() {
  let text = "";
  attempt(() => { text = localStorage.getItem(INPUT) ?? ""; });
  return text;
}
export const saveInput = (text: string) => attempt(() => (text ? localStorage.setItem(INPUT, text) : localStorage.removeItem(INPUT)));

export const parseProjectFile = parse;
