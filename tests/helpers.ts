import type { ProposedFinding } from "@/lib/types";

export const proposed = (f: Partial<ProposedFinding> = {}): ProposedFinding => ({
  decision: "required", topic: "deliverables", category: "deliverable", title: "Pages", detail: "d",
  evidenceQuote: "Home, About and Contact pages", conflictQuote: null, impact: "medium",
  whyItMatters: null, ifUnresolved: null, question: null, ...f,
});
