import { readInput, withFallback } from "@/lib/api";
import { basicScan } from "@/lib/basic-scan";
import { extractFindings } from "@/lib/provider";
import { buildReview } from "@/lib/review";
import { RequestSchema, type AnalyzeResponse, type Extraction, type Review } from "@/lib/types";

export const maxDuration = 240;

export async function POST(req: Request) {
  const input = await readInput(req, RequestSchema, "requestText", "Please enter a valid project request.");
  if (input instanceof Response) return input;

  const { requestText } = input;
  const reply = (extraction: Extraction, mode: Review["mode"]) =>
    Response.json({ originalRequest: requestText, review: buildReview(extraction, requestText, mode) } satisfies AnalyzeResponse);

  return withFallback(
    "analyze",
    async () => reply(await extractFindings(requestText, req.headers.get("x-vercel-oidc-token")), "ai"),
    () => reply(basicScan(requestText), "basic"),
  );
}
