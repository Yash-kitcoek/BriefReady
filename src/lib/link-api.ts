import "server-only";
import { fail } from "./api";
import { overLimit, StoreUnavailable } from "./review-store";

const MAX_DATA = 100_000;

/** The body holds one encrypted text. The server cannot read it, so it only checks the alphabet and the size. */
export async function readData(req: Request): Promise<string | Response> {
  if (Number(req.headers.get("content-length")) > MAX_DATA + 100) return fail(413, "This brief is too long to share as a link.");
  const body = await req.json().catch(() => null);
  if (typeof body?.data !== "string" || !/^[\w-]{20,}$/.test(body.data)) return fail(400, "This is not a valid request.");
  return body.data.length > MAX_DATA ? fail(413, "This brief is too long to share as a link.") : body.data;
}

/** Rate limit and errors, the same for every link route. `limit` counts all link calls from one address in ten minutes. */
export const linkRoute = (limit: number, handler: (req: Request) => Promise<Response>) => async (req: Request) => {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (await overLimit(`${req.method} ${ip}`, limit)) return fail(429, "Too many requests. Please wait a few minutes and try again.");
    return await handler(req);
  } catch (error) {
    if (error instanceof StoreUnavailable) return fail(501, "Live review links are not set up on this site.");
    console.error("links", req.method, (error as Error).name);
    return fail(503, "Review links are not available right now. Please try again.");
  }
};
