import { basicScan } from "@/lib/basic-scan";
import { extractFindings, InvalidModelOutput, ProviderNotConfigured } from "@/lib/provider";
import { isRateLimited } from "@/lib/rate-limit";
import { buildReview } from "@/lib/review";
import { MAX_LENGTH, RequestSchema, type AnalyzeResponse } from "@/lib/types";

export const maxDuration = 240;

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.includes("application/json"))
    return fail(400, "Send the request as JSON.");

  const body = await req.json().catch(() => null);
  if (typeof body?.requestText === "string" && body.requestText.trim().length > MAX_LENGTH)
    return fail(413, `Please shorten the request to ${MAX_LENGTH.toLocaleString("en")} characters or fewer.`);
  const input = RequestSchema.safeParse(body);
  if (!input.success) return fail(400, "Please enter a valid project request.");

  if (isRateLimited(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown"))
    return fail(429, "Too many reviews in a short time. Please wait a few minutes and try again.");

  const { requestText } = input.data;
  const reply = (review: AnalyzeResponse["review"]) =>
    Response.json({ originalRequest: requestText, review } satisfies AnalyzeResponse);

  try {
    const extraction = await extractFindings(requestText, req.headers.get("x-vercel-oidc-token"));
    return reply(buildReview(extraction, requestText, "ai"));
  } catch (error) {
    // Only the error name and status: messages can echo the client's text.
    console.error("analyze failed", (error as Error).name, (error as { status?: number }).status ?? "");
    if (error instanceof ProviderNotConfigured) return reply(buildReview(basicScan(requestText), requestText, "basic"));
    if (error instanceof InvalidModelOutput) return fail(502, "We couldn't validate the analysis. Please try again.");
    return fail(503, "We couldn't analyse this request right now. Your text is still here, so please try again.");
  }
}
