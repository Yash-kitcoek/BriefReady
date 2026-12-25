import { findOffsets } from "./evidence";
import type { Finding } from "./types";

export const TONE_ORDER = ["confirmed", "unclear"];
export const MARK: Record<string, string> = {
  confirmed: "bg-confirmed-mark", unclear: "bg-unclear-mark",
  new: "bg-risk-mark", modified: "bg-unclear-mark", removed: "bg-unclear-mark", uncertain: "bg-unclear-mark", existing: "bg-confirmed-mark",
};

/** Every occurrence of each finding's quote, plus the contradicting quote if there is one. */
export const rangesOf = (findings: Finding[], text?: string) =>
  findings.flatMap((f) => [
    ...f.offsets.map((start) => ({ id: f.id, tone: f.status, start, end: start + f.evidenceQuote!.length })),
    ...(text && f.conflictQuote ? findOffsets(text, f.conflictQuote).map((start) => ({ id: f.id, tone: f.status, start, end: start + f.conflictQuote!.length })) : []),
  ]);
