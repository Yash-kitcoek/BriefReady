import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/analyze/route";

const TEXT = "We need a Contact page.";
const good = { findings: [
  { status: "confirmed", category: "deliverable", title: "Contact page", detail: "Named.", evidenceQuote: "a Contact page", impact: "high", question: null },
  { status: "confirmed", category: "feature", title: "Booking system", detail: "Invented.", evidenceQuote: "online booking", impact: "high", question: null },
] };
const message = (text: string, stop_reason = "end_turn") =>
  Response.json({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text }], stop_reason, usage: { input_tokens: 1, output_tokens: 1 } });

// The network is mocked, so the real SDK, schema and error mapping are exercised without a live model.
const fetchMock = vi.fn<typeof fetch>();
let ip = 0;
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request("http://test/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `ip${ip++}`, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("AI_PROVIDER_API_KEY", "test-key");
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); fetchMock.mockReset(); });

it("returns a verified review and drops an invented feature", async () => {
  fetchMock.mockImplementation(async () => message(JSON.stringify(good)));
  const res = await post({ requestText: `  ${TEXT}\n` });
  const { originalRequest, review } = await res.json();
  expect(res.status).toBe(200);
  expect(originalRequest).toBe(TEXT);
  expect(review.mode).toBe("ai");
  expect(review.checklist.map((c: { text: string }) => c.text)).toEqual(["Contact page"]);
  expect(review.needsReview).toEqual(["Booking system"]);
});

it.each([["blank", { requestText: "  " }, 400], ["wrong type", { requestText: 5 }, 400], ["not JSON", "{", 400], ["null", "null", 400], ["too long", { requestText: "a".repeat(12_001) }, 413]])(
  "rejects %s input without calling the model", async (_, body, status) => {
    expect((await post(body)).status).toBe(status);
    expect(fetchMock).not.toHaveBeenCalled();
  });

it("retries malformed output once, then returns 502", async () => {
  fetchMock.mockImplementation(async () => message('{"findings": [{'));
  expect((await post({ requestText: TEXT })).status).toBe(502);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("recovers when the second reply is valid", async () => {
  fetchMock.mockImplementationOnce(async () => message("oops")).mockImplementation(async () => message(JSON.stringify(good)));
  expect((await post({ requestText: TEXT })).status).toBe(200);
});

it("returns a safe 503 when the provider is down", async () => {
  fetchMock.mockImplementation(async () => Response.json({ error: { message: "secret detail" } }, { status: 500, headers: { "retry-after-ms": "1" } }));
  const res = await post({ requestText: TEXT });
  expect(res.status).toBe(503);
  expect(await res.text()).not.toContain("secret");
});

it("labels the result as a basic scan when the provider refuses the account", async () => {
  fetchMock.mockImplementation(async () => Response.json({ error: { type: "customer_verification_required", message: "add a card" } }, { status: 403 }));
  expect((await (await post({ requestText: TEXT })).json()).review.mode).toBe("basic");
});

it("sends only the OIDC token to the gateway, never a local Anthropic key", async () => {
  vi.stubEnv("AI_PROVIDER_API_KEY", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "local-secret");
  fetchMock.mockImplementation(async () => message(JSON.stringify(good)));
  await post({ requestText: TEXT }, { "x-vercel-oidc-token": "oidc" });
  const [url, init] = fetchMock.mock.calls[0];
  const headers = new Headers(init!.headers);
  expect(String(url)).toBe("https://ai-gateway.vercel.sh/v1/messages");
  expect(headers.get("authorization")).toBe("Bearer oidc");
  expect(headers.get("x-api-key")).toBeNull();
});

it("rate limits one address", async () => {
  fetchMock.mockImplementation(async () => message(JSON.stringify(good)));
  const statuses = [];
  for (let i = 0; i < 16; i++) statuses.push((await post({ requestText: TEXT }, { "x-forwarded-for": "same" })).status);
  expect(statuses.at(-2)).toBe(200);
  expect(statuses.at(-1)).toBe(429);
});
