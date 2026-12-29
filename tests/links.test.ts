import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as one from "@/app/links/[id]/route";
import * as all from "@/app/links/route";
import { exampleProject } from "@/lib/project";
import { cancelShare, createLiveShare, isOpen, newAnswers, openLiveShare, sendAnswer, sharedSections } from "@/lib/share";
import { projectStatus } from "@/lib/status";
import type { ClientResponse, Project, Share } from "@/lib/types";
import { createFakeRedis } from "./fake-redis.mjs";

let clock = 0;
let redis = createFakeRedis();
let ip = "1.1.1.1";
const stored = () => JSON.stringify([...redis.data]);

/** Browser code calls the real route handlers; the handlers call the fake Redis. */
beforeEach(() => {
  clock = Date.now();
  redis = createFakeRedis(() => clock);
  ip = "1.1.1.1";
  vi.stubEnv("KV_REST_API_URL", "https://store.test");
  vi.stubEnv("KV_REST_API_TOKEN", "t");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    if (url === "https://store.test/multi-exec") return Response.json(JSON.parse(String(init.body)).map(redis.run));
    const req = new Request(`https://app.test${url}`, { ...init, headers: { ...(init.headers as object), "x-forwarded-for": ip } });
    const route = /^\/links\/./.test(url) ? one : all;
    return (route as Record<string, (r: Request) => Promise<Response>>)[init.method ?? "GET"](req);
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const share = async (p: Project = exampleProject()) => { const s = (await createLiveShare(p))!; return { s, project: { ...p, shares: [s] }, id: s.live!.id, key: s.live!.key }; };
const answer = (s: Share, part: Partial<ClientResponse> = {}): ClientResponse => ({ hash: s.hash, decision: "approved", name: "Asha", comment: "Fine", respondedAt: "2000-01-01T00:00:00Z", ...part });
const states = async (id: string) => (await fetch(`/links?ids=${id}`)).json();

describe("live review links", () => {
  it("shows the client the exact brief and brings the answer back by itself", async () => {
    const { s, project, id, key } = await share();
    const opened = await openLiveShare(id, key);
    if (typeof opened === "string") throw new Error(opened);
    expect(opened.shared.brief).toEqual(sharedSections(project));
    expect(opened.hash).toBe(s.hash);
    expect(await sendAnswer(id, key, answer(s, { notes: [{ label: "Timeline", line: "To be confirmed", comment: "1 March" }] }))).toBeNull();

    const { replies } = await newAnswers(project, await states(id));
    expect(replies).toEqual([expect.objectContaining({ name: "Asha", decision: "approved", hash: s.hash, unread: true, notes: [{ label: "Timeline", line: "To be confirmed", comment: "1 March" }] })]);
    expect(Date.parse(replies[0].respondedAt)).toBeGreaterThan(Date.now() - 60_000); // The server's clock, not the client's.
    expect((await newAnswers({ ...project, responses: replies }, await states(id))).replies).toEqual([]);
    expect(projectStatus({ ...project, responses: replies }).label).toBe("Approved by client");
  });
  it("stores nothing the server could read", async () => {
    const { s, id, key } = await share();
    await sendAnswer(id, key, answer(s, { comment: "Secret comment" }));
    for (const word of ["clothing", "website", "Asha", "Secret", key, s.live!.token, "1.1.1.1"]) expect(stored()).not.toContain(word);
  });
  it("stops working when cancelled, for good and only by its owner", async () => {
    const { s, project, id, key } = await share();
    await sendAnswer(id, key, answer(s));
    await expect(cancelShare({ ...s, live: { ...s.live!, token: "wrong" } })).rejects.toThrow("could not be cancelled");
    expect(typeof (await openLiveShare(id, key))).toBe("object");
    await cancelShare(s);
    expect(await openLiveShare(id, key)).toBe("cancelled");
    expect(await sendAnswer(id, key, answer(s))).toContain("cancelled");
    expect(JSON.parse(redis.data.get(`review:${id}`)!.value).data).toBeNull();
    // An answer that came in just before is not lost, and another browser learns about it.
    expect(await newAnswers(project, await states(id))).toMatchObject({ replies: [{ name: "Asha" }], cancelled: [s.id] });
    await cancelShare(s);
  });
  it("expires after 14 days, with everything in it", async () => {
    const { s, id, key } = await share();
    await sendAnswer(id, key, answer(s));
    clock += 13 * 86_400_000;
    expect(typeof (await openLiveShare(id, key))).toBe("object");
    clock += 2 * 86_400_000;
    expect(await openLiveShare(id, key)).toBe("expired");
    expect(redis.data.get(`review:${id}`) ?? null).toBeNull();
    redis.run(["LRANGE", `review:${id}:answers`]);
    expect(stored()).not.toContain(id);
    expect(isOpen(s, new Date(clock))).toBe(false);
  });
  it("ignores answers to another brief, broken ones and a wrong key", async () => {
    const { s, project, id, key } = await share();
    await sendAnswer(id, key, answer(s, { hash: "other" }));
    await fetch(`/links/${id}`, { method: "POST", body: JSON.stringify({ data: "A".repeat(60) }) });
    const { key: otherKey } = await share();
    await sendAnswer(id, otherKey, answer(s));
    expect((await newAnswers(project, await states(id))).replies).toEqual([]);
    expect(await openLiveShare(id, otherKey)).toBe("invalid");
    expect(await openLiveShare("A".repeat(22), key)).toBe("expired");
  });
  it("refuses bad input and too many calls", async () => {
    const post = (body: unknown) => fetch("/links", { method: "POST", body: JSON.stringify(body) }).then((r) => r.status);
    expect(await post({})).toBe(400);
    expect(await post({ data: "<script>alert(1)</script>....." })).toBe(400);
    expect(await post({ data: "A".repeat(100_001) })).toBe(413);
    for (const ids of ["", "short", Array(51).fill("A".repeat(22)).join()]) expect((await fetch(`/links?ids=${ids}`)).status).toBe(400);
    for (let i = 0; i < 17; i++) await post({});
    expect(await post({ data: "A".repeat(40) })).toBe(429);
    ip = "2.2.2.2";
    expect(await post({ data: "A".repeat(40) })).toBe(200);
  });
  it("falls back when no store is connected, and says so when it is down", async () => {
    vi.stubEnv("KV_REST_API_URL", "");
    expect(await createLiveShare(exampleProject())).toBeNull();
    vi.stubEnv("KV_REST_API_URL", "https://store.test");
    redis.run = () => ({ error: "ERR secret detail" });
    await expect(createLiveShare(exampleProject())).rejects.toThrow("not available right now");
  });
});
