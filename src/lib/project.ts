import { basicScan } from "./basic-scan";
import { EMPTY_ESTIMATE } from "./estimate";
import { buildReview } from "./review";
import type { AnalyzeResponse, Project, Review } from "./types";

export const EXAMPLES = [
  { label: "Clothing shop", text: "Hi, I need a modern website for my small clothing business. It should look good on mobile and have a contact section. We may need online payments later. Can you finish it quickly?" },
  { label: "Consulting firm", text: "Hi, we need a modern website for our small consulting business. It should have Home, About and Contact pages, plus a form so visitors can send enquiries. Please make it mobile-friendly. We can share the logo, but we are still preparing the text. Ideally, launch ASAP. Keep it simple." },
  { label: "Bakery orders", text: "Hello,\n\nWe run a bakery in Pune and want an online shop so we can take orders without phone calls.\nPages: Home, Menu, Cart, Checkout.\nLaunch by 15 March 2027. Budget is ₹80,000.\nPriya will send photos and prices by 10 January. No blog please.\nMaybe we add a loyalty scheme later.\nWe'll sign off once a test order goes through on a phone." },
];
export const EXAMPLE_CHANGE = "Can we also add an admin dashboard, product inventory and payment integration?";

const freshDraft = (review: Review): Project["draft"] => ({
  brief: review.brief, checklist: review.checklist, questions: review.questions, tone: "professional", message: null,
});

export function createProject({ originalRequest, review }: AnalyzeResponse, isExample = false): Project {
  const line = originalRequest.split("\n").find((l) => l.trim().length > 12) ?? originalRequest;
  return {
    schema: 1,
    id: crypto.randomUUID(),
    name: isExample ? "Example: clothing shop" : line.trim().slice(0, 60),
    isExample,
    updatedAt: new Date().toISOString(),
    originalRequest,
    review,
    draft: freshDraft(review),
    baselines: [], changeReviews: [], estimate: EMPTY_ESTIMATE, shares: [], responses: [],
  };
}

/** A new analysis replaces the draft. Agreed scope versions, client replies and prices stay. */
export const withNewReview = (project: Project, review: Review): Project => ({ ...project, review, draft: freshDraft(review), estimate: { ...project.estimate, hours: {} } });

/** The example is analysed by the same basic scan the app uses, in the browser. Nothing in it is written by hand. */
export const exampleReview = (): AnalyzeResponse => ({ originalRequest: EXAMPLES[0].text, review: buildReview(basicScan(EXAMPLES[0].text), EXAMPLES[0].text, "basic") });
export const exampleProject = () => createProject(exampleReview(), true);
