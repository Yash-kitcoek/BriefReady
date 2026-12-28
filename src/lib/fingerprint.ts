import type { Baseline } from "./types";

/** SHA-256 of each version. Every fingerprint covers the one before it, so changing an old version changes all later ones too. */
export async function fingerprints(baselines: Baseline[]): Promise<string[]> {
  const all: string[] = [];
  for (const b of baselines) {
    const content = JSON.stringify([all.at(-1) ?? "", b.version, b.createdAt, b.note, b.items.map((i) => [i.id, i.title.trim(), i.topic, i.kind])]);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
    all.push(Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join(""));
  }
  return all;
}

/** Adds a version with its fingerprint. Versions saved before fingerprints existed are covered by the new one. */
export async function seal(earlier: Baseline[], next: Baseline): Promise<Baseline> {
  return { ...next, fingerprint: (await fingerprints([...earlier, next])).at(-1) };
}

/** The first 16 characters in groups of four: short enough to read out, long enough to tell versions apart. */
export const shortPrint = (fingerprint: string) => fingerprint.slice(0, 16).replace(/(.{4})(?!$)/g, "$1 ");

/** Finds a fingerprint in pasted text, such as an old email, and says which version it belongs to. */
export function matchPrint(text: string, prints: string[]): number | "none" | "no fingerprint" {
  const found = text.toLowerCase().match(/\b[0-9a-f]{64}\b|\b(?:[0-9a-f]{4}\s?){3}[0-9a-f]{4}\b/)?.[0].replace(/\s/g, "");
  if (!found) return "no fingerprint";
  const index = prints.findIndex((p) => p.startsWith(found));
  return index < 0 ? "none" : index;
}
