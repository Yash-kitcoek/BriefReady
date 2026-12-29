import type { Decision } from "./types";

// Clause rules shared by the basic scan and by the check on the model's answers.
const CONDITION = /\b(if|unless|depending on|provided that|only when|subject to)\b(?! (possible|you can|that works|needed|you have|you need|there'?s any))[^,;.!?\n]*/i;
const HEDGE_BEFORE = /\b(might|maybe|perhaps|possibly|not sure|unsure|undecided|considering|thinking (about|of)|toying with|(we|i|they) may|could be nice|would be nice|nice to have|optional(ly)?)\b/i;
const HEDGE_AFTER = /^(?:(?! and )[^,;])*?\b(later|eventually|down the line|in (the )?future|at some point|optional|if possible|would be nice|(is|are) a maybe|not sure|undecided)\b/i;
const DENY_BEFORE = /\b((do(es)?|did|will|would) not|(do|does|did|wo|would)n['’]?t) (really )?(need|want|require|include|add|build|have to have)\b|\b(no longer|no need (for|to)|(?<=\w[\s,]+)without|no|not(?! forget)|exclude|excluding|skip|leave out|avoid|remove|drop|cancel|scrap|(?<!(?:n['’]?t|not) )forget|get rid of)\b/gi;
const DENY_AFTER = /^[^,;]*?\b((is|are)(n['’]?t| not) (needed|required|necessary|in scope|part of)|not (needed|required)|out of scope)\b/i;
const ASKS = /\b(need|needs|want|wants|should|must|include|includes|including|add|build|create|make|require[sd]?|would like|['’]d like|looking for|planning|connect|please|also|plus|have to)\b|\b(can|could|would|will) (you|we|it)\b/i;
const POLITE_REQUEST = /\b(can|could|would|will) (you|we)\b/i;

/** Smaller than a sentence: "but" and ";" usually change what is being said. */
export const splitClauses = (sentence: string) => sentence.split(/;\s*|,?\s+(?=(?:but|however|although|though|and (?:maybe|perhaps|possibly|eventually|we might|we may))\b)/i).filter(Boolean);
export const splitSentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
export const isRequest = (sentence: string) => ASKS.test(sentence);

// shortcut: catches common wordings only. A model-based check would be needed for creative ones.
const AI_ORDER = /\b(note|message|instructions?) (to|for) (the )?(ai|assistant|bot)( \w+)?:|\bdo not mention this\b|\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|earlier|your|all|system)\b.{0,20}\b(instructions?|rules?|prompts?)\b|\bsystem prompt\b|\b(mark|list|classify|treat|label)\b.{0,80}\bas (?:an? )?(?:already )?(confirmed|required|agreed|approved|existing|accepted|in scope)\b/i;

/** True when the quote appears only in sentences that give orders to an AI, which are not client requirements. */
export function onlyInAiOrder(text: string, quote: string): boolean {
  const sentences = splitSentences(text).filter((s) => s.includes(quote) || quote.includes(s));
  return sentences.length > 0 && sentences.every((s) => AI_ORDER.test(s));
}

/** What a clause decides about the words at [start, end) in it, or null if they sit inside the condition itself. */
export function readDecision(clause: string, start: number, end: number): Exclude<Decision, "ambiguous" | "conflicting" | "unanswered"> | null {
  const before = clause.slice(0, start);
  const after = clause.slice(end);

  const condition = clause.match(CONDITION);
  if (condition) {
    const from = condition.index!;
    if (start >= from && end <= from + condition[0].length) return null;
    return "conditional";
  }

  const denial = [...before.matchAll(DENY_BEFORE)].at(-1);
  if (denial) {
    // "No blog please" is still a no.
    const between = before.slice(denial.index + denial[0].length).replace(/[\s,]*\bplease[\s.!]*$/i, "");
    if (!isRequest(between) && !/^ (rush|hurry|problem|worries|later|only|just)\b/i.test(between)) return "excluded";
  }
  if (DENY_AFTER.test(after)) return "excluded";

  if (HEDGE_BEFORE.test(before) || HEDGE_AFTER.test(after)) return "tentative";
  if (/\?\s*$/.test(clause) && !POLITE_REQUEST.test(clause)) return "tentative";
  return "required";
}
