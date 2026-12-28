import type { Category, Impact, ProposedFinding, Topic } from "./types";

type Check = { about: RegExp; title: string; topic: Topic; category: Category; impact: Impact; question: string };
const check = (title: string, topic: Topic, category: Category, impact: Impact, about: RegExp, question: string): Check => ({ title, topic, category, impact, about, question });

/** Extra questions for a kind of project. A check is skipped when the request already mentions it. */
export const TEMPLATES = {
  website: {
    label: "Website",
    checks: [
      check("Domain and hosting", "maintenance", "responsibility", "medium", /\bdomain\b|hosting/i, "Do you already have a domain name and hosting, and who manages them?"),
      check("Phones and browsers", "platform", "constraint", "medium", /mobile|phone|responsive|browser|tablet/i, "Which phones, tablets and browsers must it work on?"),
      check("How visitors get in touch", "features", "feature", "medium", /contact|\bforms?\b|enquir|inquir/i, "How should visitors contact you, for example by form, email or phone?"),
      check("Search engine setup", "features", "feature", "low", /\bseo\b|search engine|google/i, "Do you need search engine setup, such as page titles and Google indexing?"),
    ],
  },
  ecommerce: {
    label: "Online shop",
    checks: [
      check("Number of products", "deliverables", "deliverable", "medium", /\d+ (products|items)|catalogue?/i, "How many products will you sell at launch, and who adds them?"),
      check("Payment methods", "payments", "feature", "medium", /payment|\bcards?\b|\bupi\b|paypal|stripe|razorpay/i, "Which payment methods should customers be able to use?"),
      check("Shipping", "features", "feature", "medium", /shipping|courier|delivery (charges?|areas?|fees?)|pick-?up/i, "Where do you deliver, and how are delivery charges worked out?"),
      check("Stock tracking", "admin", "feature", "medium", /\bstock\b|inventory/i, "Do you need to track stock, and who updates it?"),
      check("Returns and tax", "other", "other", "low", /returns?\b|refund|\btax\b|\bgst\b|\bvat\b/i, "What are your rules for returns, refunds and tax?"),
    ],
  },
  app: {
    label: "Mobile app",
    checks: [
      check("Android, iPhone or both", "platform", "constraint", "high", /android|\bios\b|iphone/i, "Should the app run on Android, iPhone or both?"),
      check("User accounts", "authentication", "feature", "medium", /log ?in|sign ?(in|up)|accounts?\b|register/i, "Do users need an account, and how should they sign in?"),
      check("Connected systems", "integrations", "feature", "medium", /\bapis?\b|integrat|connect/i, "Does the app need data from a system you already use?"),
      check("Notifications", "features", "feature", "low", /notif/i, "Should the app send notifications, and for what?"),
      check("App store publishing", "maintenance", "responsibility", "medium", /app store|play store|publish/i, "Who publishes the app and owns the store accounts?"),
    ],
  },
  design: {
    label: "UI/UX design",
    checks: [
      check("Number of screens", "deliverables", "deliverable", "high", /\d+ (screens?|pages?)/i, "Which screens need a design, and in which sizes?"),
      check("Wireframes", "deliverables", "deliverable", "medium", /wireframe|prototype/i, "Do you want wireframes or a clickable prototype before the final design?"),
      check("Revision rounds", "revisions", "acceptance", "medium", /revision|rounds?\b/i, "How many rounds of changes should be included?"),
      check("Brand material", "content", "content_asset", "medium", /brand|logo|fonts?\b/i, "Do you have a logo, colours and fonts we should use?"),
      check("Final files", "deliverables", "deliverable", "low", /figma|sketch|source files?|\bpsd\b/i, "Which files do you need at the end, for example Figma or PNG?"),
    ],
  },
} satisfies Record<string, { label: string; checks: Check[] }>;

export type Template = keyof typeof TEMPLATES;
export const TEMPLATE_KEYS = Object.keys(TEMPLATES) as [Template, ...Template[]];

/** Adds the template's open questions. They are always "unanswered", so a template can never confirm anything. */
export function withTemplateGaps(findings: ProposedFinding[], template: Template | undefined, requestText: string): ProposedFinding[] {
  if (!template) return findings;
  const { label, checks } = TEMPLATES[template];
  const covered = [requestText, ...findings.map((f) => f.title)].join("\n");
  return [
    ...findings,
    ...checks.filter((c) => !c.about.test(covered)).map(({ title, topic, category, impact, question }): ProposedFinding => ({
      decision: "unanswered", topic, category, title, impact, question, evidenceQuote: null, conflictQuote: null, whyItMatters: null, ifUnresolved: null,
      detail: `Suggested by the ${label} project type. The request does not mention it.`,
    })),
  ];
}
