import { criteriaLines, proposedBoundaries } from "./export";
import { ClientResponse, SharedBriefSchema, type ClientResponse as Reply, type Project, type SharedBrief } from "./types";

const SHARE_DAYS = 14;

const toBase64Url = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Response(bytes).body!.pipeThrough(stream)).arrayBuffer());
}

const encode = async (value: unknown) => toBase64Url(await pipe(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream("deflate-raw")));
const decode = async (code: string): Promise<unknown> => JSON.parse(new TextDecoder().decode(await pipe(fromBase64Url(code.trim()), new DecompressionStream("deflate-raw"))));

/** Identifies the exact text the client saw, so an answer cannot be attached to a later draft. */
async function hashOf(brief: SharedBrief) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(brief)));
  return toBase64Url(new Uint8Array(digest));
}

export async function createShare(project: Project, origin: string, now = new Date()) {
  const shared: SharedBrief = {
    id: crypto.randomUUID(),
    name: project.name,
    brief: [
      ...project.draft.brief.map((s) => ({ label: s.label, lines: s.fields.map((f) => f.value.trim()).filter(Boolean) })),
      { label: "When each item is done", lines: criteriaLines(project.draft.checklist) },
      ...proposedBoundaries(project.draft.boundaries),
    ].filter((s) => s.lines.length),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SHARE_DAYS * 86_400_000).toISOString(),
  };
  // After "#", so browsers never send the brief to our server.
  const url = `${origin}/review#${await encode(shared)}`;
  return { url, share: { id: shared.id, hash: await hashOf(shared), createdAt: shared.createdAt, expiresAt: shared.expiresAt } };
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
