import { readInput, withFallback } from "@/lib/api";
import { basicCompare, verifyChanges } from "@/lib/compare";
import { extractChanges } from "@/lib/provider";
import { CompareRequestSchema } from "@/lib/types";

export const maxDuration = 240;

export async function POST(req: Request) {
  const input = await readInput(req, CompareRequestSchema, "message", "Please enter a client message and save a scope version first.");
  if (input instanceof Response) return input;

  const { message, scope } = input;
  return withFallback(
    "compare",
    async () => Response.json(verifyChanges(await extractChanges(message, scope, req.headers.get("x-vercel-oidc-token")), scope, message, "ai")),
    () => Response.json(verifyChanges(basicCompare(message, scope), scope, message, "basic")),
  );
}
