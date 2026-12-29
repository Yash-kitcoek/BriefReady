import { fail, readInput, withFallback } from "@/lib/api";
import { reconsiderFinding } from "@/lib/provider";
import { verifyEvidence } from "@/lib/review";
import { ReconsiderSchema, type ReconsiderResponse } from "@/lib/types";

export const maxDuration = 240;

/** A second look at one finding, with the user's remark. The answer is only a suggestion: the user saves it or not. */
export async function POST(req: Request) {
  const input = await readInput(req, ReconsiderSchema, "requestText", "Please write what the AI got wrong.");
  if (input instanceof Response) return input;

  return withFallback(
    "reconsider",
    async () => {
      const { findings } = await reconsiderFinding(input, req.headers.get("x-vercel-oidc-token"));
      // The same checks as in a full review, so agreeing with the user cannot make up a quote.
      const { findings: [finding = null] } = verifyEvidence(findings.slice(0, 1), input.requestText, "ai", input.messages);
      return Response.json({ finding } satisfies ReconsiderResponse);
    },
    () => fail(503, "The AI is not available right now. You can still set this point yourself."),
  );
}
