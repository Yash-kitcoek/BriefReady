import { criteriaLines, proposedBoundaries } from "./export";
import { ClientResponse, LinkStateSchema, SHARE_DAYS, SharedBriefSchema, type ClientResponse as Reply, type Project, type Share, type SharedBrief } from "./types";

const toBase64Url = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(bytes: BufferSource, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Response(bytes).body!.pipeThrough(stream)).arrayBuffer());
}

const pack = (value: unknown) => pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream("deflate-raw"));
const unpack = async (bytes: BufferSource): Promise<unknown> => JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate-raw"))));
const encode = async (value: unknown) => toBase64Url(await pack(value));
const decode = (code: string) => unpack(fromBase64Url(code.trim()));

const importKey = (key: string) => crypto.subtle.importKey("raw", fromBase64Url(key), "AES-GCM", false, ["encrypt", "decrypt"]);
/** AES-256-GCM. The key travels after "#" in the link, which browsers never send, so the server stores text it cannot read. */
export async function encrypt(value: unknown, key: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await importKey(key), await pack(value)));
  return toBase64Url(new Uint8Array([...iv, ...sealed]));
}
/** Fails if the text was changed or the key is wrong. */
export async function decrypt(data: string, key: string): Promise<unknown> {
  const bytes = fromBase64Url(data);
  return unpack(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, await importKey(key), bytes.slice(12)));
}

/** Identifies the exact text the client saw, so an answer cannot be attached to a later draft. */
async function hashOf(brief: SharedBrief) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(brief)));
  return toBase64Url(new Uint8Array(digest));
}

/** The brief as the client sees it. */
export const sharedSections = ({ draft }: Pick<Project, "draft">): SharedBrief["brief"] => [
  ...draft.brief.map((s) => ({ label: s.label, lines: s.fields.map((f) => f.value.trim()).filter(Boolean) })),
  { label: "When each item is done", lines: criteriaLines(draft.checklist) },
  ...proposedBoundaries(draft.boundaries),
].filter((s) => s.lines.length);

async function prepare(project: Project, now: Date): Promise<{ shared: SharedBrief; share: Share }> {
  const brief = sharedSections(project);
  const dates = { createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + SHARE_DAYS * 86_400_000).toISOString() };
  const shared: SharedBrief = { id: crypto.randomUUID(), name: project.name, brief, ...dates };
  return { shared, share: { id: shared.id, hash: await hashOf(shared), ...dates, brief, version: project.baselines.at(-1)?.version ?? null } };
}

/** The whole brief inside the link. Used when no review store is connected. */
export async function createShare(project: Project, origin: string, now = new Date()) {
  const { shared, share } = await prepare(project, now);
  // After "#", so browsers never send the brief to our server.
  return { url: `${origin}/review#${await encode(shared)}`, share };
}

export const liveUrl = (origin: string, { live }: Share) => (live ? `${origin}/review?id=${live.id}#${live.key}` : null);

/** A link kept on the server: short, cancellable, and the answer comes back by itself. Null when no store is connected. */
export async function createLiveShare(project: Project): Promise<Share | null> {
  const { shared, share } = await prepare(project, new Date());
  const key = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const response = await fetch("/links", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: await encrypt(shared, key) }) });
  if (response.status === 501) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.id) throw new Error(typeof body?.error === "string" ? body.error : "The link could not be made. Please try again.");
  return { ...share, live: { id: body.id, key, token: body.token } };
}

export async function cancelShare({ live }: Share, keepalive = false) {
  if (!live) return;
  const response = await fetch(`/links/${live.id}`, { method: "DELETE", keepalive, headers: { authorization: `Bearer ${live.token}` } });
  if (!response.ok) throw new Error("The link could not be cancelled. Please try again.");
}

export const isOpen = (s: Share, now = new Date()) => !s.cancelledAt && s.expiresAt > now.toISOString();

/** What the client's page shows for a live link. */
export async function openLiveShare(id: string, key: string): Promise<{ shared: SharedBrief; hash: string; answers: Reply[] } | "cancelled" | "expired" | "invalid" | "offline"> {
  const response = await fetch(`/links/${encodeURIComponent(id)}`, { cache: "no-store" }).catch(() => null);
  if (response?.status === 404) return "expired";
  if (!response?.ok) return "offline";
  try {
    const { state, data, answers } = LinkStateSchema.parse(await response.json());
    if (state === "cancelled" || !data) return "cancelled";
    const shared = SharedBriefSchema.parse(await decrypt(data, key));
    return { shared, hash: await hashOf(shared), answers: await readAnswers(answers, key) };
  } catch {
    return "invalid";
  }
}

export async function sendAnswer(id: string, key: string, reply: Reply): Promise<string | null> {
  const response = await fetch(`/links/${encodeURIComponent(id)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: await encrypt(reply, key) }) }).catch(() => null);
  if (response?.ok) return null;
  const body = await response?.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : "Your answer could not be sent. It is still here, so please try again.";
}

/** Anyone with the link could add nonsense, so unreadable answers are skipped. The time is the server's. */
async function readAnswers(answers: { at: string; data: string }[], key: string): Promise<Reply[]> {
  const read = await Promise.all(answers.map(async ({ at, data }) => {
    const reply = ClientResponse.safeParse(await decrypt(data, key).catch(() => null));
    return reply.success ? [{ ...reply.data, respondedAt: at }] : [];
  }));
  return read.flat();
}

/** New answers to this project's open links, each tied to the exact brief that was answered. */
export async function newAnswers(project: Project, states: Record<string, unknown>): Promise<{ replies: Reply[]; cancelled: string[] }> {
  const replies: Reply[] = [];
  const cancelled: string[] = [];
  for (const share of project.shares) {
    const state = share.live && LinkStateSchema.safeParse(states[share.live.id]);
    if (!state || !state.success) continue;
    if (state.data.state === "cancelled" && !share.cancelledAt) cancelled.push(share.id);
    for (const reply of await readAnswers(state.data.answers, share.live!.key))
      if (reply.hash === share.hash && !project.responses.some((r) => r.hash === reply.hash && r.respondedAt === reply.respondedAt)) replies.push({ ...reply, unread: true });
  }
  return { replies, cancelled };
}

export async function openShare(fragment: string): Promise<{ shared: SharedBrief; hash: string } | null> {
  try {
    const shared = SharedBriefSchema.parse(await decode(fragment.replace(/^#/, "")));
    return { shared, hash: await hashOf(shared) };
  } catch {
    return null;
  }
}

export const createResponseCode = (reply: Reply) => encode(reply);

/** Accepts a reply only if it answers a link this project created. */
export async function readResponseCode(code: string, project: Project): Promise<Reply | string> {
  let reply: Reply;
  try {
    reply = ClientResponse.parse(await decode(code));
  } catch {
    return "This is not a valid response code. Ask the client to copy the whole code.";
  }
  if (!project.shares.some((s) => s.hash === reply.hash)) return "This response is for a different brief or an older link from another project.";
  if (project.responses.some((r) => r.hash === reply.hash && r.respondedAt === reply.respondedAt)) return "You have already recorded this response.";
  return reply;
}
