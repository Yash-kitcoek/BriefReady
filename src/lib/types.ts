import { z } from "zod";

export const MAX_LENGTH = 12_000;
export const TBC = "To be confirmed";

const Level = z.enum(["high", "medium", "low"]);
const Category = z.enum([
  "goal", "deliverable", "feature", "content_asset", "constraint",
  "timeline", "responsibility", "acceptance", "other",
]);

export const RequestSchema = z.object({ requestText: z.string().trim().min(1).max(MAX_LENGTH) });

/** What the model (or the basic scan) proposes. Ids, brief, checklist and question links are built in code. */
export const ExtractionSchema = z.object({
  findings: z.array(
    z.object({
      status: z.enum(["confirmed", "unclear", "missing"]),
      category: Category,
      title: z.string(),
      detail: z.string(),
      evidenceQuote: z.string().nullable(),
      impact: Level,
      question: z.string().nullable(),
    }),
  ),
});

export type Extraction = z.infer<typeof ExtractionSchema>;
export type ProposedFinding = Extraction["findings"][number];
export type Finding = ProposedFinding & { id: string };
export type Status = Finding["status"];
export type Category = Finding["category"];

export type BriefField = {
  value: string;
  state: "confirmed" | "to_confirm";
  sourceFindingIds: string[];
  edited?: boolean;
};
export type BriefSection = { key: string; label: string; fields: BriefField[] };
export type ChecklistItem = { id: string; text: string; sourceFindingIds: string[]; checked: boolean };
export type ClientQuestion = {
  id: string;
  priority: Finding["impact"];
  question: string;
  reason: string;
  relatedFindingIds: string[];
};

export type Review = {
  mode: "ai" | "basic";
  findings: Finding[];
  /** Proposals whose quote was not in the request. Shown as a warning, never used in the brief. */
  needsReview: string[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
};

export type AnalyzeResponse = { originalRequest: string; review: Review };

export const CATEGORY_LABELS: Record<Category, string> = {
  goal: "Goals",
  deliverable: "Deliverables",
  feature: "Features",
  content_asset: "Content and assets",
  constraint: "Constraints",
  timeline: "Timeline",
  responsibility: "Responsibilities",
  acceptance: "Acceptance",
  other: "Other",
};
