import { readInput, withFallback } from "@/lib/api";
import { basicScan, withCoreGaps } from "@/lib/basic-scan";
import { clientText } from "@/lib/conversation";
import { extractFindings } from "@/lib/provider";
import { buildReview } from "@/lib/review";
import { withTemplateGaps } from "@/lib/templates";
import { RequestSchema, type AnalyzeResponse, type Extraction, type Review } from "@/lib/types";

export const maxDuration = 240;

export async function POST(req: Request) {
  const input = await readInput(req, RequestSchema, "requestText", "Please enter a valid project request.");
  if (input instanceof Response) return input;

  const { requestText, template, messages } = input;
  const said = clientText(requestText, messages);
  const reply = (extraction: Extraction, mode: Review["mode"]) =>
    Response.json({ originalRequest: requestText, messages, review: buildReview({ findings: withTemplateGaps(extraction.findings, template, said) }, requestText, mode, messages) } satisfies AnalyzeResponse);

  return withFallback(
    "analyze",
    async () => {
      const { findings } = await extractFindings(requestText, req.headers.get("x-vercel-oidc-token"), messages);
      return reply({ findings: withCoreGaps(findings, "The request does not mention this.") }, "ai");
    },
    () => reply(basicScan(said), "basic"),
  );
}
