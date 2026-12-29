import { isOpen, newAnswers } from "./share";
import { listProjects, loadProject, saveProject } from "./storage";
import type { ClientResponse } from "./types";

export const SYNCED = "briefready:synced";

/** Fetches answers to every open live link and saves them with their project. Asks nothing when there is no such link. */
export async function syncAnswers(): Promise<{ project: string; reply: ClientResponse }[]> {
  const projects = listProjects().filter((p) => p.shares.some((s) => s.live && isOpen(s)));
  const ids = projects.flatMap((p) => p.shares.flatMap((s) => (s.live && isOpen(s) ? [s.live.id] : [])));
  const arrived: { project: string; reply: ClientResponse }[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const response = await fetch(`/links?ids=${ids.slice(i, i + 50).join(",")}`, { cache: "no-store" });
    if (!response.ok) return arrived;
    const states = await response.json();
    for (const { id } of projects) {
      const before = loadProject(id);
      if (!before) continue;
      const { replies, cancelled } = await newAnswers(before, states);
      // Decrypting takes a moment: the user may have typed, or another tab may have saved the same answers.
      const now = loadProject(id);
      if (!now) continue;
      const fresh = replies.filter((r) => !now.responses.some((x) => x.hash === r.hash && x.respondedAt === r.respondedAt));
      if (!fresh.length && !cancelled.length) continue;
      const at = new Date().toISOString();
      saveProject({ ...now, updatedAt: at, responses: [...now.responses, ...fresh], shares: now.shares.map((s) => (cancelled.includes(s.id) ? { ...s, cancelledAt: s.cancelledAt ?? at } : s)) });
      arrived.push(...fresh.map((reply) => ({ project: now.name, reply })));
    }
  }
  if (arrived.length) window.dispatchEvent(new Event(SYNCED));
  return arrived;
}
