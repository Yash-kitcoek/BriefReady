import "server-only";
import type { z } from "zod";
import { InvalidModelOutput, ProviderUnavailable } from "./provider-errors";
import { isRateLimited } from "./rate-limit";
import { MAX_LENGTH } from "./types";

const MAX_BODY = 200_000;

export const fail = (status: number, error: string) => Response.json({ error }, { status });
const tooLong = () => fail(413, `Please shorten the text to ${MAX_LENGTH.toLocaleString("en")} characters or fewer.`);

/** Checks type, size and shape, then the rate limit. Returns the parsed body or the error response to send. */
export async function readInput<T extends z.ZodType>(req: Request, schema: T, textField: string, invalid: string): Promise<z.infer<T> | Response> {
  if (!req.headers.get("content-type")?.includes("application/json")) return fail(400, "Send the request as JSON.");
  if (Number(req.headers.get("content-length")) > MAX_BODY) return tooLong();
  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BODY) return tooLong();

  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  const text = body?.[textField];
  if (typeof text === "string" && text.trim().length > MAX_LENGTH) return tooLong();
  const input = schema.safeParse(body);
  if (!input.success) return fail(400, invalid);

  if (isRateLimited(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown"))
    return fail(429, "Too many reviews in a short time. Please wait a few minutes and try again.");
  return input.data;
}

/** Runs the AI path. Only an unusable account or a used-up limit falls back to keyword rules; other failures are reported. */
export async function withFallback(route: string, ai: () => Promise<Response>, basic: () => Response): Promise<Response> {
  try {
    return await ai();
  } catch (error) {
    // Only the error name and status: messages can echo the client's text.
    console.error(route, "failed", (error as Error).name, (error as { status?: number }).status ?? "");
    if (error instanceof ProviderUnavailable) return basic();
    if (error instanceof InvalidModelOutput) return fail(502, "We couldn't validate the analysis. Please try again.");
    return fail(503, "We couldn't analyse this right now. Your text is still here, so please try again.");
  }
}
