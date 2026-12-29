import { basicScan } from "./basic-scan";
import { isCorrected } from "./correct";
import { EMPTY_ESTIMATE } from "./estimate";
import { buildReview } from "./review";
import { suggestBoundaries, suggestCriteria } from "./suggest";
import { ProjectSchema, type AnalyzeResponse, type Boundary, type Project, type Review } from "./types";

export const EXAMPLES = [
  { label: "Clothing shop", text: "Hi, I need a modern website for my small clothing business. It should look good on mobile and have a contact section. We may need online payments later. Can you finish it quickly?" },
  { label: "Consulting firm", text: "Hi, we need a modern website for our small consulting business. It should have Home, About and Contact pages, plus a form so visitors can send enquiries. Please make it mobile-friendly. We can share the logo, but we are still preparing the text. Ideally, launch ASAP. Keep it simple." },
  { label: "Bakery orders", text: "Hello,\n\nWe run a bakery in Pune and want an online shop so we can take orders without phone calls.\nPages: Home, Menu, Cart, Checkout.\nLaunch by 15 March 2027. Budget is ₹80,000.\nPriya will send photos and prices by 10 January. No blog please.\nMaybe we add a loyalty scheme later.\nWe'll sign off once a test order goes through on a phone." },
];
export const EXAMPLE_CHAT = `04/01/27, 10:12 am - Meera: Hi, we need a 5-page website for our yoga studio. Home, About, Classes, Pricing and Contact pages please.
04/01/27, 10:14 am - Meera: Launch by 1 March 2027. Maybe online booking later.
04/01/27, 11:02 am - Yash: Thanks! Do you also want a blog?
05/01/27, 9:30 am - Meera: No blog please. But make it 8 pages instead.
07/01/27, 6:45 pm - Meera: Please remove the Pricing page. And yes, we need online booking now.
09/01/27, 8:20 am - Meera: Can we launch by 15 February 2027 instead? Budget is Rs 60,000.`;
export const EXAMPLE_CHANGE = "Can we also add an admin dashboard, product inventory and payment integration?";

const freshDraft = (review: Review): Project["draft"] => ({
  brief: review.brief, checklist: review.checklist, questions: review.questions, tone: "professional", message: null,
  boundaries: suggestBoundaries(review.findings), settled: [],
});

/** True when a new analysis would throw away the user's own changes. */
export function isEdited(project: Project) {
  const { draft, review } = project;
  const text = (d: Project["draft"]) => JSON.stringify(ProjectSchema.shape.draft.parse({ ...d, tone: "professional" }));
  return isCorrected(project) || text(draft) !== text(freshDraft(review));
}

/** Projects saved before criteria and boundaries existed. Their "Not included" lines move to the exclusions with any edits. */
export function withSuggestions(p: Project): Project {
  const old = p.draft.brief.find((s) => s.key === "excluded");
  const kept = (old?.fields ?? []).filter((f) => f.value.trim()).map((f, i): Boundary => ({ id: `x${i + 1}`, kind: "exclusion", text: f.value, confirmed: true, note: "From your brief.", findingId: f.sourceFindingIds[0] ?? null }));
  const suggested = suggestBoundaries(p.review.findings).filter((b) => !(b.kind === "exclusion" && b.confirmed));
  return {
    ...p,
    draft: {
      ...p.draft,
      brief: p.draft.brief.filter((s) => s !== old),
      checklist: p.draft.checklist.map((i) => ({ ...i, criteria: suggestCriteria(i.text, p.review.findings) })),
      boundaries: [...kept, ...suggested],
    },
  };
}

/** What the client wants and who it is for, in their words: "Website for small consulting business". */
export function projectName(originalRequest: string, review: Review): string {
  const main = review.findings.find((f) => f.decision === "required" && f.topic === "deliverables")?.title;
  if (!main) return "New project";
  if (/ for /i.test(main)) return main;
  const owner = originalRequest.match(/\bfor (?:my|our|the|a|an) ([^.,;:!?\n]{3,48}?)(?= (?:that|which|who|so|and|with|by|in|to)\b|[.,;:!?\n]|$)/i)?.[1].trim();
  return owner ? `${main} for ${owner}` : main;
}

/** Projects saved before names were derived carry the first 60 characters of the message, cut mid-word. */
const oldName = (originalRequest: string) => (originalRequest.split("\n").find((l) => l.trim().length > 12) ?? originalRequest).trim().slice(0, 60);
export const withProperName = (p: Project): Project => (p.name === oldName(p.originalRequest) ? { ...p, name: projectName(p.originalRequest, p.review) } : p);

export function createProject({ originalRequest, messages, review }: AnalyzeResponse, isExample = false, template?: Project["template"]): Project {
  const now = new Date().toISOString();
  return {
    schema: 1,
    id: crypto.randomUUID(),
    name: isExample ? "Example: clothing shop" : projectName(originalRequest, review),
    isExample,
    createdAt: now,
    updatedAt: now,
    originalRequest,
    messages,
    template,
    review,
    draft: freshDraft(review),
    baselines: [], changeReviews: [], estimate: EMPTY_ESTIMATE, shares: [], responses: [],
  };
}

/** A new analysis replaces the draft. Agreed scope versions, client replies and prices stay. */
export const withNewReview = (project: Project, review: Review): Project => ({ ...project, review, draft: freshDraft(review), estimate: { ...project.estimate, hours: {} } });

/** The example is analysed by the same basic scan the app uses, in the browser. Nothing in it is written by hand. */
export const exampleReview = (): AnalyzeResponse => ({ originalRequest: EXAMPLES[0].text, messages: [], review: buildReview(basicScan(EXAMPLES[0].text), EXAMPLES[0].text, "basic") });
export const exampleProject = () => createProject(exampleReview(), true);
