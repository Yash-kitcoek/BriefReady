import { clientSupplies } from "./basic-scan";
import { quoted } from "./evidence";
import type { Boundary, Finding, Topic } from "./types";

// Suggestions come from these written rules, not from AI, so they cost no AI call and never pass as the client's words.

const CRITERIA: [pattern: RegExp, checks: string[]][] = [
  [/\bforms?\b|enquir|inquir/i, ["A test message sent through the form arrives at the agreed address.", "Missing or wrong entries show a clear message."]],
  [/log[- ]?in|sign[- ]?(in|up)|account|registration|authentication/i, ["An agreed test user can sign in and sign out.", "A wrong password shows a clear message."]],
  [/dashboard|admin|inventory|stock|order management|back[- ]?office/i, ["Each agreed task can be completed with a test account.", "People without access cannot open it."]],
  [/payment|checkout|\bcart\b|order(ing|s)\b/i, ["A test order goes through from start to confirmation.", "A failed or cancelled payment shows a clear message."]],
  [/shop|store|e-?commerce/i, ["The agreed products show the right name, price and picture.", "A test order goes through from start to confirmation."]],
  [/book|appointment|reservation/i, ["A test booking reaches the agreed person.", "A time that is already taken cannot be booked."]],
  [/search|filter/i, ["Searching for a known item finds it.", "A search with no result says so."]],
  [/galler/i, ["Every supplied photo loads and is not stretched or cut off."]],
  [/newsletter/i, ["A test address is added to the agreed mailing list."]],
  [/logo|banner|poster|illustration/i, ["Delivered in the agreed file types and sizes.", "The client has approved one final version."]],
  [/wireframe|prototype|mock-?up|design/i, ["Every agreed screen is included.", "The client has approved one final version."]],
  [/\bapp\b/i, ["It installs and opens on the agreed devices.", "Every agreed screen can be reached and used."]],
  [/contact (section|page)/i, ["It shows the agreed contact details.", "Phone, email and map links open correctly."]],
  [/landing page|one-page/i, ["The agreed text and images are in place.", "Every link and button works."]],
  [/\bpages?\b|section/i, ["The agreed text and images are in place.", "Every link and button on it works."]],
  [/web ?site|\bsite\b/i, ["Every agreed page opens from the menu.", "Every link and button works."]],
];
const DEFAULT_CRITERIA = ["It works as described in the agreed scope.", "The client has seen it and confirmed it."];
const ON_SCREEN = /site|page|shop|store|\bapp\b|section/i;
const MOBILE = /mobile|phone|responsive/i;

/** Checks that show when one deliverable is done. The phone check appears only if the client asked for phones. */
export function suggestCriteria(title: string, findings: Pick<Finding, "decision" | "category" | "title">[]): string[] {
  const checks = CRITERIA.find(([pattern]) => pattern.test(title))?.[1] ?? DEFAULT_CRITERIA;
  const mobile = ON_SCREEN.test(title) && findings.some((f) => f.decision === "required" && f.category === "constraint" && MOBILE.test(f.title));
  return mobile ? [...checks, "It can be read and used on a phone without scrolling sideways."] : checks;
}

type Suggestion = Pick<Boundary, "kind" | "text">;
/** What it is fair to assume, rule out or wait for while a decision is still open. */
const WHILE_OPEN: Partial<Record<Topic, Suggestion[]>> = {
  content: [{ kind: "assumption", text: "The client supplies the final text, images and logo." }, { kind: "dependency", text: "Final text, images and logo, before the pages are built." }],
  deadline: [{ kind: "assumption", text: "The delivery date is fixed only after the scope is agreed." }],
  approval: [{ kind: "assumption", text: "One named person gives feedback and the final approval." }],
  revisions: [{ kind: "assumption", text: "The number of revision rounds is agreed before work starts." }],
  maintenance: [{ kind: "exclusion", text: "Hosting, updates and support after launch, unless agreed separately." }],
};
/** What the work has to wait for, once the client asks for it. */
const NEEDED: [pattern: RegExp, text: string][] = [
  [/web ?site|\bsite\b|landing page|online shop|online store/i, "Access to the domain name and hosting."],
  [/payment|checkout/i, "A payment provider account in the client's name."],
  [/\bapp\b/i, "App store developer accounts in the client's name."],
  [/crm|integration|analytics|whatsapp|newsletter/i, "Access to the client's accounts for the services being connected."],
];

/** Assumptions, exclusions and dependencies. Only what the client said starts as confirmed. */
export function suggestBoundaries(findings: Finding[]): Boundary[] {
  const all: Omit<Boundary, "id">[] = [];
  const add = (b: Omit<Boundary, "id">) => { if (!all.some((x) => x.kind === b.kind && x.text === b.text)) all.push(b); };

  for (const f of findings) {
    if (f.decision === "excluded") add({ kind: "exclusion", text: quoted(f), confirmed: true, note: f.evidenceQuote ? "The client said this." : "You added this.", findingId: f.id });
    if (f.decision === "required" && f.topic === "content" && f.evidenceQuote && clientSupplies(f.evidenceQuote)) add({ kind: "dependency", text: quoted(f), confirmed: true, note: "The client said this.", findingId: f.id });
    if (["tentative", "conditional"].includes(f.decision) && ["deliverable", "feature"].includes(f.category))
      add({ kind: "exclusion", text: `${f.title}: raised but not agreed, so not included for now.`, confirmed: false, note: "Suggested because the client has not decided.", findingId: f.id });
    if (f.status !== "confirmed")
      for (const s of WHILE_OPEN[f.topic] ?? []) add({ ...s, confirmed: false, note: `Suggested because this is open: ${f.title}.`, findingId: null });
    if (f.decision === "required")
      for (const [pattern, text] of NEEDED) if (pattern.test(f.title)) add({ kind: "dependency", text, confirmed: false, note: `Suggested because the client asks for: ${f.title}.`, findingId: null });
  }
  return all.map((b, i) => ({ id: `b${i + 1}`, ...b }));
}
