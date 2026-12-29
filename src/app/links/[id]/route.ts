import { fail } from "@/lib/api";
import { linkRoute, readData } from "@/lib/link-api";
import { addAnswer, cancelReview, readReviews } from "@/lib/review-store";

const idOf = (req: Request) => new URL(req.url).pathname.split("/").at(-1)!;
const GONE = "This link has expired or was cancelled.";

/** What the client's browser needs: the encrypted brief and the answers so far. */
export const GET = linkRoute(200, async (req) => {
  const [review] = await readReviews([idOf(req)]);
  return review ? Response.json(review) : fail(404, GONE);
});

export const POST = linkRoute(20, async (req) => {
  const data = await readData(req);
  if (data instanceof Response) return data;
  const result = await addAnswer(idOf(req), data);
  if (result === "closed") return fail(410, GONE);
  if (result === "full") return fail(409, "This link has received too many answers. Ask for a new one.");
  return Response.json({ ok: true });
});

export const DELETE = linkRoute(60, async (req) => {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return (await cancelReview(idOf(req), token)) ? Response.json({ ok: true }) : fail(403, "Only the person who made this link can cancel it.");
});
