import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** What the server keeps for one review link. `data` and the answers are encrypted in the browser; the key never reaches us. */
type Stored = { data: string | null; owner: string; expiresAt: string; cancelled: boolean };
export type Answer = { at: string; data: string };
export type StoredReview = { state: "open" | "cancelled"; data: string | null; expiresAt: string; answers: Answer[] };

const MAX_ANSWERS = 50;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const key = (id: string) => `review:${id}`;
const answersKey = (id: string) => `review:${id}:answers`;

export class StoreUnavailable extends Error {}

/** Redis over HTTP (Upstash). Both names are in use, depending on how the database was connected. */
async function run(...commands: (string | number)[][]): Promise<unknown[]> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new StoreUnavailable("No review store is connected");
  const response = await fetch(`${url}/multi-exec`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(8_000),
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(commands),
  });
  const results = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(results) || results.some((r) => r.error)) throw new Error(`Review store failed with ${response.status}`);
  return results.map((r) => r.result);
}

/** Counted in the store, so the limit holds across server instances. Addresses are hashed and forgotten after ten minutes. */
export async function overLimit(ip: string, limit: number) {
  const k = `limit:${hash(ip).slice(0, 24)}:${Math.floor(Date.now() / 600_000)}`;
  const [count] = await run(["INCR", k], ["EXPIRE", k, 600]);
  return Number(count) > limit;
}

export async function createReview(data: string, days: number) {
  const id = randomBytes(16).toString("base64url");
  const token = randomBytes(32).toString("base64url");
  const seconds = days * 86_400;
  const expiresAt = new Date(Date.now() + seconds * 1000).toISOString();
  await run(["SET", key(id), JSON.stringify({ data, owner: hash(token), expiresAt, cancelled: false } satisfies Stored), "EX", seconds]);
  return { id, token, expiresAt };
}

export async function readReviews(ids: string[]): Promise<(StoredReview | null)[]> {
  const results = await run(...ids.flatMap((id) => [["GET", key(id)], ["LRANGE", answersKey(id), 0, -1]]));
  return ids.map((_, i) => {
    const raw = results[2 * i] as string | null;
    if (!raw) return null;
    const { data, expiresAt, cancelled } = JSON.parse(raw) as Stored;
    return { state: cancelled ? "cancelled" : "open", data, expiresAt, answers: (results[2 * i + 1] as string[]).map((a) => JSON.parse(a)) };
  });
}

export async function addAnswer(id: string, data: string): Promise<"saved" | "closed" | "full"> {
  const [review] = await readReviews([id]);
  if (review?.state !== "open") return "closed";
  if (review.answers.length >= MAX_ANSWERS) return "full";
  // The server's clock, so an answer cannot be backdated.
  await run(["RPUSH", answersKey(id), JSON.stringify({ at: new Date().toISOString(), data } satisfies Answer)], ["EXPIREAT", answersKey(id), Math.ceil(Date.parse(review.expiresAt) / 1000)]);
  return "saved";
}

/** Deletes the brief at once. The empty record stays until the link would have expired, so the client is told it was cancelled. */
export async function cancelReview(id: string, token: string): Promise<boolean> {
  const [raw] = (await run(["GET", key(id)])) as [string | null];
  if (!raw) return true; // Already expired: nothing left to cancel.
  const stored = JSON.parse(raw) as Stored;
  if (!timingSafeEqual(Buffer.from(hash(token)), Buffer.from(stored.owner))) return false;
  await run(["SET", key(id), JSON.stringify({ ...stored, data: null, cancelled: true } satisfies Stored), "KEEPTTL"]);
  return true;
}
