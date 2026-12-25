import type { Category, Extraction, ProposedFinding } from "./types";

type VagueTerm = { pattern: RegExp; category: Category; impact: "high" | "medium" | "low"; why: string; ask: string };

const VAGUE_TERMS: VagueTerm[] = [
  { pattern: /\b(asap|as soon as possible|urgent(ly)?|soon)\b/i, category: "timeline", impact: "high", why: "Urgency without a calendar date.", ask: "What is the latest acceptable delivery date?" },
  { pattern: /\b(quick(ly)?|fast)\b/i, category: "constraint", impact: "high", why: "No measurable speed target or delivery date is given.", ask: "When you mention speed, do you mean the delivery date, a page-load target, or both?" },
  { pattern: /\bcomplete (web)?(site|app|application|solution|system|platform)\b/i, category: "deliverable", impact: "high", why: "Does not say which pages, functions or content make it complete.", ask: "Which pages and key functions are required for launch?" },
  { pattern: /\bsimple\b/i, category: "feature", impact: "medium", why: "Does not define which steps or features are in scope.", ask: "Which exact actions should a user be able to complete?" },
  { pattern: /\b(user[- ]friendly|intuitive|easy to use)\b/i, category: "constraint", impact: "medium", why: "No target user or usability measure is given.", ask: "Who will use it, and what should they be able to do easily?" },
  { pattern: /\b(modern|clean|professional|sleek)\b/i, category: "constraint", impact: "medium", why: "A subjective style word that needs references.", ask: "Can you share 2-3 reference websites or a preferred visual direction?" },
  { pattern: /\b(robust|scalable)\b/i, category: "constraint", impact: "medium", why: "No expected load, uptime or failure behaviour is given.", ask: "How many users or how much data should it handle, and what must never fail?" },
  { pattern: /\bresponsive\b/i, category: "constraint", impact: "low", why: "Could mean screen sizes or reaction speed.", ask: "Which devices and screen sizes must it support?" },
];

const REQUESTS = /\b(need|needs|want|wants|should|must|include|includes|including|add|build|create|require[sd]?|would like|looking for)\b/i;
const TENTATIVE = /\b(not sure|unsure|maybe|perhaps|might|possibly|ideally)\b|\?/i;
const NEGATED = /\b(no|not|never|don'?t|doesn'?t|won'?t)\b|n’t\b/i;
const FEATURE = /\b(form|log ?in|sign ?up|search|checkout|shopping cart|payments?|dashboard|booking|gallery|blog|newsletter|chat|notifications?|admin panel)\b/i;
const PAGE_LIST = /\b[A-Z][\w-]*(?:(?:, and |, | and )[A-Z][\w-]*)* pages\b/;
const DATE = /\b\d{1,2}(st|nd|rd|th)? (of )?(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b|\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\.? \d{1,4}\b|\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b(in|within) (\d+|two|three|four|five|six) (days?|weeks?|months?)\b/i;
const MONEY = /[$€£₹]\s?\d|\b\d[\d,.]*k? ?(usd|eur|gbp|inr|dollars|euros|pounds|rupees)\b/i;
const PLATFORM = /\b(mobile[- ]friendly|android|ios|iphone|wordpress|shopify|wix|webflow|react|accessib(le|ility)|wcag)\b/i;
const CLIENT_SUPPLIES = /\b(we|i)( will| can|['’]ll) (share|provide|supply|send|write|give)\b/i;
const APPROVAL = /\b(approv(e|al|ed)|sign[- ]?off|acceptance|accepted|review rounds?|revisions?)\b/i;

const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1).toLowerCase();

export function findVagueTerms(text: string) {
  return VAGUE_TERMS.flatMap((term) => {
    const match = text.match(term.pattern);
    return match ? [{ ...term, match: match[0] }] : [];
  });
}

/** Keyword rules used when no AI provider is available. It quotes whole sentences and never paraphrases them. */
export function basicScan(text: string): Extraction {
  const findings: ProposedFinding[] = [];
  const confirm = (category: Category, title: string, quote: string) =>
    findings.push({ status: "confirmed", category, title, detail: "Stated directly in the request.", evidenceQuote: quote, impact: "medium", question: null });

  for (const raw of text.split(/(?<=[.!?])\s+|\n+/)) {
    const sentence = raw.trim();
    if (!sentence) continue;
    const feature = sentence.match(FEATURE)?.[0];
    const asks = REQUESTS.test(sentence);

    if (TENTATIVE.test(sentence)) {
      if (asks || feature || DATE.test(sentence) || MONEY.test(sentence))
        findings.push({ status: "unclear", category: feature ? "feature" : "other", title: "Tentative or open wording", detail: "The request raises this point without settling it.", evidenceQuote: sentence, impact: "medium", question: `You wrote "${sentence}" Can you confirm what you would like here?` });
      continue;
    }
    // "without" only excludes something when it is about a feature, not in "without phone calls".
    if (NEGATED.test(sentence) || (feature && /\bwithout\b/i.test(sentence))) {
      if (asks || feature) confirm("constraint", "Stated limit or exclusion", sentence);
      continue;
    }
    if (DATE.test(sentence)) confirm("timeline", "Date or duration mentioned", sentence);
    if (MONEY.test(sentence)) confirm("constraint", "Amount mentioned", sentence);
    if (PLATFORM.test(sentence)) confirm("constraint", capitalise(sentence.match(PLATFORM)![0]), sentence);
    if (CLIENT_SUPPLIES.test(sentence)) confirm("content_asset", "Material the client says they can supply", sentence);
    if (APPROVAL.test(sentence)) confirm("acceptance", "Review or approval mentioned", sentence);
    if (/^pages: *\S/i.test(sentence)) confirm("deliverable", sentence.replace(/\.$/, ""), sentence);
    else if (asks && /\bpages\b/i.test(sentence)) confirm("deliverable", sentence.match(PAGE_LIST)?.[0] ?? "Pages", sentence);
    if (asks && feature) confirm("feature", capitalise(feature), sentence);
  }

  for (const term of findVagueTerms(text))
    findings.push({ status: "unclear", category: term.category, title: `"${term.match}" is not defined`, detail: term.why, evidenceQuote: term.match, impact: term.impact, question: term.ask });

  const missing = (category: Category, impact: "high" | "medium", title: string, question: string) =>
    findings.push({ status: "missing", category, title, detail: "The basic scan did not find this in the request.", evidenceQuote: null, impact, question });
  const confirmed = (category: Category) => findings.some((f) => f.status === "confirmed" && f.category === category);

  if (!confirmed("deliverable")) missing("deliverable", "high", "Exact deliverables", "Which pages, screens or files do you expect to receive?");
  if (!confirmed("timeline")) missing("timeline", "high", "Delivery date", "What is the target launch date, and are there any milestones before it?");
  if (!MONEY.test(text)) missing("constraint", "medium", "Budget", "Is there a budget or budget range for this project?");
  if (!confirmed("content_asset")) missing("content_asset", "medium", "Who supplies content and assets", "Who will provide the text, images and logo, and by what date?");
  if (!confirmed("acceptance")) missing("acceptance", "medium", "Approval process", "Who approves the finished work, and what will they check?");

  return { findings };
}
