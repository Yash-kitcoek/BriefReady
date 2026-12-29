import { fail } from "@/lib/api";
import { linkRoute, readData } from "@/lib/link-api";
import { createReview, readReviews } from "@/lib/review-store";
import { SHARE_DAYS } from "@/lib/types";

// Not under /api/: the firewall allows 40 calls there in ten minutes, which protects the AI. Checking for answers would use them up.

export const POST = linkRoute(20, async (req) => {
  const data = await readData(req);
  if (data instanceof Response) return data;
  return Response.json(await createReview(data, SHARE_DAYS));
});

/** The freelancer's browser asks about all its open links at once. Answers are encrypted; the brief is not sent back. */
export const GET = linkRoute(200, async (req) => {
  const ids = new URL(req.url).searchParams.get("ids")?.split(",") ?? [];
  if (!ids.length || ids.length > 50 || !ids.every((id) => /^[\w-]{22}$/.test(id))) return fail(400, "Send the ids of the links.");
  const reviews = await readReviews(ids);
  return Response.json(Object.fromEntries(ids.map((id, i) => [id, reviews[i] && { state: reviews[i].state, answers: reviews[i].answers }])));
});
