const WINDOW_MS = 10 * 60_000;
const LIMIT = 30;
const hits = new Map<string, number[]>();

// shortcut: counts per server instance only, backed by the Vercel Firewall rule in docs/SECURITY.md. Use a shared store if that rule goes.
export function isRateLimited(ip: string, now = Date.now()) {
  if (hits.size > 5_000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) return true;
  hits.set(ip, [...recent, now]);
  return false;
}
