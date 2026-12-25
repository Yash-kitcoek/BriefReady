const WINDOW_MS = 10 * 60_000;
const LIMIT = 15;
const hits = new Map<string, number[]>();

// shortcut: counts per server instance, move to a Vercel Firewall rate-limit rule if the endpoint is abused.
export function isRateLimited(ip: string, now = Date.now()) {
  if (hits.size > 5_000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) return true;
  hits.set(ip, [...recent, now]);
  return false;
}
