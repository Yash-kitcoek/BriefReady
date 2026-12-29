import { isRequest, readDecision, splitClauses, splitSentences } from "./language";
import { TOPICS } from "./topics";
import type { Category, Extraction, Impact, ProposedFinding, Topic } from "./types";

type VagueTerm = { pattern: RegExp; topic: Topic; category: Category; impact: Impact; why: string; ask: string };

// "finish it quickly" is about the date; "a fast site" is about speed.
const ABOUT_DELIVERY = String.raw`(?<=\b(?:finish|finished|deliver|delivered|launch|complete|completed|done|ready|live|turnaround|build|built|need it)\b[^.?!\n]{0,60})`;
const VAGUE_TERMS: VagueTerm[] = [
  { pattern: new RegExp(String.raw`\b(?:asap|as soon as possible|urgent(?:ly)?|soon)\b|\b(?:quickly|quick|fast)\b${ABOUT_DELIVERY}`, "i"), topic: "deadline", category: "timeline", impact: "high", why: "Urgency without a calendar date.", ask: "What is the latest acceptable delivery date, and are there any milestones before it?" },
  { pattern: new RegExp(String.raw`\b(?:quickly|quick|fast)\b(?!${ABOUT_DELIVERY})`, "i"), topic: "performance", category: "constraint", impact: "medium", why: "No measurable speed target is given.", ask: "How fast should it feel, for example a page-load time you have in mind?" },
  { pattern: /\bcomplete (web)?(site|app|application|solution|system|platform)\b/i, topic: "deliverables", category: "deliverable", impact: "high", why: "Does not say which pages, functions or content make it complete.", ask: "Which pages and key functions are required for launch?" },
  { pattern: /\bsimple\b/i, topic: "features", category: "feature", impact: "medium", why: "Does not define which steps or features are in scope.", ask: "Which exact actions should a user be able to complete?" },
  { pattern: /\b(user[- ]friendly|intuitive|easy to use)\b/i, topic: "audience", category: "constraint", impact: "medium", why: "No target user or usability measure is given.", ask: "Who will use it, and what should they be able to do easily?" },
  { pattern: /\b(modern|clean|professional|sleek|stylish|beautiful|nice[- ]looking)\b/i, topic: "design", category: "constraint", impact: "medium", why: "A subjective style word that needs references.", ask: "Can you share 2-3 reference websites or a preferred visual direction?" },
  { pattern: /\b(robust|scalable)\b/i, topic: "performance", category: "constraint", impact: "medium", why: "No expected load, uptime or failure behaviour is given.", ask: "How many users or how much data should it handle, and what must never fail?" },
];

type Term = { pattern: RegExp; title: string; topic: Topic; category: Category };
const term = (title: string, topic: Topic, category: Category, source: string): Term => ({ title, topic, category, pattern: new RegExp(String.raw`\b(?:${source})\b`, "gi") });

// Longer phrases first: a later term cannot claim words an earlier one used.
const TERMS: Term[] = [
  term("Admin dashboard", "admin", "feature", "admin(?:istration)? (?:dashboard|panel|area)|back[- ]?office|cms|content management system"),
  term("Inventory management", "admin", "feature", "(?:product |stock )?inventory(?: management)?|stock (?:management|tracking)"),
  term("Order management", "admin", "feature", "order (?:management|tracking)|track orders"),
  term("Dashboard", "admin", "feature", "dashboard"),
  term("Contact form", "features", "feature", "(?:contact|enquiry|inquiry) forms?"),
  term("Contact section", "deliverables", "deliverable", "contact section"),
  term("Form", "features", "feature", "forms?"),
  term("Newsletter", "features", "feature", "(?:email )?newsletters?(?: sign[- ]?ups?)?"),
  term("Login and accounts", "authentication", "feature", "(?:user |social |member |customer )?(?:log[- ]?ins?|sign[- ]?ins?|sign[- ]?ups?|authentication|accounts?|registration)|(?:users?|customers?|members?) (?:can |to |should )?(?:log in|sign in|sign up|register)"),
  term("Online payments", "payments", "feature", "(?:online |card |upi )?payments?(?: integration| gateway| processing)?|pay online|stripe|razorpay|paypal"),
  term("Shopping cart and checkout", "payments", "feature", "(?:shopping )?cart(?: and checkout)?|checkout"),
  term("Search", "features", "feature", "search(?: bar| function(?:ality)?)?|filters?"),
  term("Booking", "features", "feature", "(?:online )?(?:booking|appointment|reservation)s?(?: system| calendar)?"),
  term("Photo gallery", "features", "feature", "(?:photo |image )?galler(?:y|ies)"),
  term("Blog", "features", "feature", "blogs?"),
  term("Live chat", "integrations", "feature", "(?:live )?chat|chat ?bots?|whatsapp (?:button|chat|integration)"),
  term("Notifications", "features", "feature", "(?:push |email |sms )?notifications?"),
  term("Reviews and testimonials", "features", "feature", "testimonials?|(?:customer|product) reviews?"),
  term("Several languages", "features", "feature", "multi-?lingual|multiple languages|translations?"),
  term("Online ordering", "payments", "feature", "online order(?:ing|s)|order online"),
  term("CRM connection", "integrations", "feature", "crm"),
  term("Analytics", "integrations", "feature", "(?:google )?analytics"),
  term("SEO", "features", "feature", "seo|search engine optimi[sz]ation"),
  term("Third-party integration", "integrations", "feature", "integrat(?:e|es|ion|ions)(?: with)?"),
  term("Online shop", "deliverables", "deliverable", "(?:online|web|e-?commerce) (?:shop|store|site|website)"),
  term("One-page site", "deliverables", "deliverable", "(?:one|single)[- ]page(?: (?:web ?)?site)?"),
  term("Banners", "deliverables", "deliverable", "(?:social media |insta(?:gram)? |web )?banners?"),
  term("Landing page", "deliverables", "deliverable", "landing page"),
  term("Mobile app", "deliverables", "deliverable", "(?:mobile|android|ios|iphone|phone) apps?"),
  term("Mobile-friendly layout", "platform", "constraint", "mobile[- ]friendly|mobile[- ]responsive|responsive|(?:good|well|works?) on (?:mobiles?|phones?)|on mobile"),
  term("Website", "deliverables", "deliverable", "web ?sites?|(?<!on-)sites?"),
  term("Web app", "deliverables", "deliverable", "web ?app(?:lication)?s?"),
  term("Logo design", "deliverables", "deliverable", "logo design|(?:re-?design|design|create|make|need|want)(?: us| me)? (?:a |an |our |the )?(?:new )?logo"),
  term("Accessibility", "platform", "constraint", "accessib(?:le|ility)|wcag"),
  ...["WordPress", "Shopify", "Wix", "Webflow", "React", "Android", "iOS"].map((name) => term(name, "platform", "constraint", name)),
];

export const DATE_PATTERN = /\b\d{1,2}(st|nd|rd|th)? (of )?(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b( \d{4}\b)?|\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\.? \d{1,4}\b|\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b(in|within) (\d+|one|two|three|four|five|six) (days?|weeks?|months?)\b|\b(this|next|by|before|on) (mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(by|before) (diwali|holi|eid|christmas|new year|easter)\b/i;
const DELIVERY = /\b(launch|live|deadline|deliver(ed|y)?|finish(ed)?|complete(d)?|done|ready|need it|by|within|before|in)\b/i;
const NO_RUSH = /\b(no (rush|hurry)|take your time|not urgent|whenever you can)\b/i;
const MONEY = /[$€£₹]\s?\d|\brs\.?\s?\d|\b\d[\d,.]*k? ?(usd|eur|gbp|inr|dollars|euros|pounds|rupees)\b/i;
const CLIENT_SUPPLIES = /\b(we|i|[A-Z][a-z]+)( will| can|['’]ll) (share|provide|supply|send|write|give)\b/;
const MATERIAL = /\b(logos?|text|copy|content|photos?|images?|pictures|prices|brand|videos?|assets|material)\b/i;
/** "Priya will send photos": the client promises material. */
export const clientSupplies = (sentence: string) => CLIENT_SUPPLIES.test(sentence) && MATERIAL.test(sentence);
const APPROVAL = /\b(approv(e|es|al|ed)|sign[- ]?off|acceptance|accepted)\b/i;
const REVISIONS = /\b(\d+|one|two|three|four|five) (rounds?|sets?) of (revisions?|changes|edits|feedback)\b|\b(\d+|one|two|three) (revisions?|review rounds?)\b/i;
/** "One-page site" is a kind of site, not a count. */
const PAGE_COUNT = /\b(\d{1,3}|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/i;
const SUPPORT = /\b(maintenance|support after|ongoing support|after launch|hosting)\b/i;

const PAGE = "(?:[Hh]ome|[Aa]bout(?: [Uu]s)?|[Cc]ontact(?: [Uu]s)?|[Ss]ervices|[Mm]enu|[Gg]allery|FAQ|[Pp]ricing|[Tt]eam|[Pp]ortfolio|[Ss]hop|[Pp]roducts|[Cc]art|[Cc]heckout|[A-Z][a-z]+)";
const PAGE_LIST = new RegExp(String.raw`\b${PAGE}(?:(?:, and |, | and | & )${PAGE})* pages?\b`);
const PAGE_LABEL = /^pages?: *(.+?)\.?$/i;
const pageNames = (list: string) => list.replace(/ pages?$/i, "").split(/, and |, | and | & /).map((s) => s.trim()).filter(Boolean);

const CONDITIONAL_OR_HEDGED = {
  tentative: { detail: "The client is considering this but has not decided.", ask: (t: string) => `Should ${t} be part of this project, or left for later?` },
  conditional: { detail: "The client wants this only under a condition.", ask: (t: string) => `You mentioned ${t} with a condition. Does that condition apply to this project?` },
};

export function findVagueTerms(text: string) {
  return VAGUE_TERMS.flatMap((t) => {
    const match = text.match(t.pattern);
    return match ? [{ ...t, match: match[0] }] : [];
  });
}

/** Known features and deliverables in the text, with what each clause decides about them. */
export function scanTerms(text: string): ProposedFinding[] {
  const found: ProposedFinding[] = [];
  for (const sentence of splitSentences(text)) {
    if (!isRequest(sentence) && !PAGE_LABEL.test(sentence) && !/\b(no|not|without|maybe|might|if|keep|remove|drop|cancel|scrap|skip|avoid|exclude)\b|n['’]t\b/i.test(sentence)) continue;
    for (const raw of splitClauses(sentence)) {
      const clause = raw.trim();
      const add = (title: string, topic: Topic, category: Category, start: number, end: number) => {
        const decision = readDecision(clause, start, end);
        if (!decision) return;
        const open = decision === "tentative" || decision === "conditional" ? CONDITIONAL_OR_HEDGED[decision] : null;
        found.push({
          decision, topic, category, title, evidenceQuote: clause, conflictQuote: null, impact: "medium",
          detail: open?.detail ?? (decision === "excluded" ? "The client says this is not wanted." : "Stated directly in the request."),
          whyItMatters: open && TOPICS[topic].why, ifUnresolved: open && TOPICS[topic].risk,
          question: open && open.ask(title.toLowerCase()),
        });
      };

      let rest = clause;
      const label = clause.match(PAGE_LABEL);
      const list = clause.match(PAGE_LIST);
      if (label) {
        for (const name of pageNames(label[1])) add(`${name} page`, "deliverables", "deliverable", 0, 0);
        continue;
      }
      if (list && !/^(Landing|One|Single|This|Each|Every|The|Web)\b/.test(list[0])) {
        for (const name of pageNames(list[0])) add(`${name[0].toUpperCase()}${name.slice(1)} page`, "deliverables", "deliverable", list.index!, list.index! + list[0].length);
        rest = rest.replace(list[0], (m) => " ".repeat(m.length));
      }
      for (const t of TERMS) {
        rest = rest.replace(t.pattern, (m, offset: number) => {
          add(t.title, t.topic, t.category, offset, offset + m.length);
          return " ".repeat(m.length);
        });
      }
    }
  }
  return found;
}

const CLEAR_REQUEST = /\b(need|needs|want|wants|must|should|would like|has to|have to|able to|please|make sure)\b|\b(can|could|would) (you|we)\b/i;
const LEAD_IN = /^(?:(?:please|also|and|so|then)[,\s]+)*(?:(?:can|could|would) (?:you|we) (?:please |also )*)?(?:(?:we|i|it|they|you)\s+(?:also\s+)?(?:need|needs|want|wants|would like|must|should|has to|have to)\s+(?:to\s+)?(?:be able to\s+)?)?/i;

/** Sentences that ask for something no rule recognised. They are quoted whole, so a request is never dropped silently. */
export function unknownRequests(text: string, quotes: string[]) {
  return splitSentences(text)
    .filter((s) => CLEAR_REQUEST.test(s) && readDecision(s, s.length, s.length) !== "excluded" && !quotes.some((q) => s.includes(q) || q.includes(s)))
    .map((quote) => {
      const words = (quote.replace(LEAD_IN, "") || quote).replace(/[.!?]+$/, "").split(/\s+/);
      const title = words.slice(0, 8).join(" ").replace(/[,;:]$/, "");
      return { quote, title: `${title[0].toUpperCase()}${title.slice(1)}${words.length > 8 ? "..." : ""}` };
    });
}

/** Decisions every project needs. Adds the ones no finding mentions, so a gap is never missed silently. */
export function withCoreGaps(findings: ProposedFinding[], detail: string): ProposedFinding[] {
  const all = [...findings];
  const gap = (topic: Topic, category: Category, impact: Impact, title: string, question: string) =>
    all.push({ decision: "unanswered", topic, category, title, detail, evidenceQuote: null, conflictQuote: null, impact, whyItMatters: null, ifUnresolved: null, question });
  const has = (topic: Topic) => findings.some((f) => f.topic === topic);

  const deliverables = findings.filter((f) => f.topic === "deliverables");
  const settled = deliverables.some((f) => f.decision === "unanswered" || (f.decision === "required" && /\bpages?\b|one-page|logo|banner/i.test(f.title)));
  if (!settled) gap("deliverables", "deliverable", "high", "Exact pages or files", "Which pages, screens or files do you expect to receive?");
  if (!has("deadline")) gap("deadline", "timeline", "high", "Delivery date", "What is the target launch date, and are there any milestones before it?");
  if (!has("content")) gap("content", "content_asset", "medium", "Who supplies content and assets", "Who will provide the text, images and logo, and by what date?");
  if (!has("budget")) gap("budget", "constraint", "medium", "Budget", "Is there a budget or budget range for this project?");
  if (!has("approval")) gap("approval", "acceptance", "medium", "Approval process", "Who approves the finished work, and what will they check?");
  return all;
}

/** "5-page website", then "make it 8 pages". Models tend to overlook the count, so code always looks for it in a conversation. */
export const pageCounts = (text: string): ProposedFinding[] =>
  splitSentences(text).flatMap((s) => s.match(PAGE_COUNT)?.[0] ?? []).map((quote) => ({
    decision: "required", topic: "other", category: "constraint", title: "Number of pages", detail: "Stated directly in the request.", evidenceQuote: quote, conflictQuote: null, impact: "medium", whyItMatters: null, ifUnresolved: null, question: null,
  }));

const ABOUT_LAUNCH = /\b(launch\w*|go(es)? live|live by|deadline|deliver\w*|finish\w*|complete\w*|done|ready|need it)\b/i;
const ABOUT_MONEY = /\b(budget|pay|spend|cost|price)\b/i;
/** True when the clause gives the project's date or budget, not the date of a photo delivery or the price of a product. */
export const givesValue = (topic: Topic, clause: string) =>
  topic === "deadline" ? DATE_PATTERN.test(clause) && ABOUT_LAUNCH.test(clause) && !MATERIAL.test(clause) : topic === "budget" && MONEY.test(clause) && ABOUT_MONEY.test(clause);

/** Keyword rules used when no AI provider is available. It quotes the client and never paraphrases. */
export function basicScan(text: string): Extraction {
  const findings = scanTerms(text);
  const confirm = (topic: Topic, category: Category, title: string, quote: string) =>
    findings.push({ decision: "required", topic, category, title, detail: "Stated directly in the request.", evidenceQuote: quote, conflictQuote: null, impact: "medium", whyItMatters: null, ifUnresolved: null, question: null });

  for (const sentence of splitSentences(text)) {
    if (clientSupplies(sentence)) confirm("content", "content_asset", "Material the client says they will supply", sentence);
    else if (DATE_PATTERN.test(sentence) && DELIVERY.test(sentence)) confirm("deadline", "timeline", "Delivery date", sentence);
    if (MONEY.test(sentence)) confirm("budget", "constraint", "Budget", sentence);
    if (APPROVAL.test(sentence)) confirm("approval", "acceptance", "Approval", sentence);
    if (REVISIONS.test(sentence)) confirm("revisions", "acceptance", "Revision limit", sentence);
    if (SUPPORT.test(sentence)) confirm("maintenance", "responsibility", "Support after launch", sentence);
  }

  for (const t of findVagueTerms(text))
    findings.push({ decision: "ambiguous", topic: t.topic, category: t.category, title: `"${t.match}" is not defined`, detail: t.why, evidenceQuote: t.match, conflictQuote: null, impact: t.impact, whyItMatters: null, ifUnresolved: null, question: t.ask });

  findings.push(...pageCounts(text));

  // "Live this Friday" and "no rush" cannot both be the plan.
  const relaxed = splitSentences(text).find((s) => NO_RUSH.test(s));
  const date = findings.find((f) => f.topic === "deadline" && f.evidenceQuote !== relaxed);
  if (relaxed && date) Object.assign(date, { decision: "conflicting", conflictQuote: relaxed, impact: "high", detail: "The request gives a date in one place and says there is no hurry in another.", question: "Is the date fixed, or can it move?" });

  for (const { title, quote } of unknownRequests(text, findings.flatMap((f) => f.evidenceQuote ?? [])))
    findings.push({ decision: "ambiguous", topic: "other", category: "other", title, detail: "The client asks for something here, but the basic scan does not know this feature.", evidenceQuote: quote, conflictQuote: null, impact: "medium", whyItMatters: null, ifUnresolved: null, question: `Could you tell me a little more about this: "${quote}"` });

  const has = (topic: Topic) => findings.some((f) => f.topic === topic);
  const requires = (topic: Topic) => findings.some((f) => f.topic === topic && f.decision === "required");
  const missing = (topic: Topic, category: Category, impact: Impact, title: string, question: string) =>
    findings.push({ decision: "unanswered", topic, category, title, detail: "The basic scan did not find this in the request.", evidenceQuote: null, conflictQuote: null, impact, whyItMatters: null, ifUnresolved: null, question });

  // Checklist from topics.ts. Login and payment details are asked only when the client requires them.
  if (requires("payments")) missing("payments", "feature", "medium", "Payment provider and refunds", "Which payment methods and provider should be used, and who handles refunds?");
  if (requires("authentication")) missing("authentication", "feature", "medium", "Who can sign in and how", "Who needs an account, and how should they sign in and reset a password?");
  if (!has("revisions")) missing("revisions", "acceptance", "low", "Revision limit", "How many rounds of changes should be included?");
  if (!has("maintenance")) missing("maintenance", "responsibility", "low", "Support after launch", "Who will handle hosting, updates and fixes after launch?");

  return { findings: withCoreGaps(findings, "The basic scan did not find this in the request.") };
}
