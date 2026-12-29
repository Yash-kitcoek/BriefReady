import { z } from "zod";
import { TEMPLATE_KEYS } from "./templates";
import { TOPIC_KEYS, type Topic } from "./topics";

export const MAX_LENGTH = 12_000;
export const TBC = "To be confirmed";

const Level = z.enum(["high", "medium", "low"]);
const CategorySchema = z.enum([
  "goal", "deliverable", "feature", "content_asset", "constraint",
  "timeline", "responsibility", "acceptance", "other",
]);
const TopicSchema = z.enum(TOPIC_KEYS);
const TemplateSchema = z.enum(TEMPLATE_KEYS);

/** What the client's words decide. Status is derived from this in code, so the two can never disagree. */
const Decision = z.enum(["required", "excluded", "tentative", "conditional", "ambiguous", "conflicting", "unanswered"]);

const Proposed = z.object({
  decision: Decision,
  topic: TopicSchema,
  category: CategorySchema,
  title: z.string(),
  detail: z.string(),
  evidenceQuote: z.string().nullable(),
  /** Only for "conflicting": the second statement that contradicts evidenceQuote. */
  conflictQuote: z.string().nullable(),
  impact: Level,
  whyItMatters: z.string().nullable(),
  ifUnresolved: z.string().nullable(),
  question: z.string().nullable(),
});

export const ExtractionSchema = z.object({ findings: z.array(Proposed) });
/** For several messages, the model also says which earlier words a point replaces. */
export const ConversationExtractionSchema = z.object({ findings: z.array(Proposed.extend({ replacesQuote: z.string().nullable() })) });

/** One message of a pasted conversation, as a range of the request text. Oldest first. */
const MessageSchema = z.object({
  from: z.string().max(80),
  /** As shown to the user: "12 Jan 2027, 10:15" or "Day 2". */
  at: z.string().max(40).nullable(),
  /** False for the freelancer's own messages. They are context, never evidence. */
  byClient: z.boolean(),
  start: z.number().int().min(0),
  end: z.number().int().min(1),
});

const BaseFinding = Proposed.extend({
  id: z.string(),
  status: z.enum(["confirmed", "unclear", "missing"]),
  /** Findings about one underlying decision share this key. Scoring and questions count it once. */
  decisionKey: z.string(),
  /** Every position of evidenceQuote in the request. More than one means the exact source is ambiguous. */
  offsets: z.array(z.number()),
  /** Why code changed the proposed decision, if it did. */
  caution: z.string().nullable(),
  /** The client's earlier words that a later message changed or cancelled. */
  replaces: z.array(z.object({ quote: z.string(), offset: z.number() })).optional(),
  /** The user added this point. It may have no quote, and then it never shows as the client's words. */
  added: z.boolean().optional(),
});
/** `was`: what the analysis said before the user corrected it. */
const FindingSchema = BaseFinding.extend({ was: BaseFinding.optional() });

const BriefFieldSchema = z.object({
  value: z.string(),
  state: z.enum(["confirmed", "to_confirm"]),
  sourceFindingIds: z.array(z.string()),
  edited: z.boolean().optional(),
});
const BriefSectionSchema = z.object({ key: z.string(), label: z.string(), fields: z.array(BriefFieldSchema) });
const ChecklistItemSchema = z.object({
  id: z.string(), text: z.string(), sourceFindingIds: z.array(z.string()), checked: z.boolean(),
  /** Checks that show the item is done. Suggested by rules, then edited by the user. */
  criteria: z.array(z.string()).default([]),
});
const BoundarySchema = z.object({
  id: z.string(),
  kind: z.enum(["assumption", "exclusion", "dependency"]),
  text: z.string(),
  /** False until the freelancer confirms it. Unconfirmed lines are marked everywhere they appear. */
  confirmed: z.boolean(),
  note: z.string(),
  findingId: z.string().nullable(),
});
const QuestionSchema = z.object({
  id: z.string(),
  priority: Level,
  category: CategorySchema,
  question: z.string(),
  reason: z.string(),
  relatedFindingIds: z.array(z.string()),
});

const Mode = z.enum(["ai", "basic"]);
const ReviewSchema = z.object({
  mode: Mode,
  findings: z.array(FindingSchema),
  /** Proposals whose quote was not in the request, or came from a sentence giving orders to an AI. Shown as a warning, never used in the brief. */
  needsReview: z.array(z.string()),
  /** Findings the user took out. They can be brought back. */
  rejected: z.array(FindingSchema).optional(),
  brief: z.array(BriefSectionSchema),
  checklist: z.array(ChecklistItemSchema),
  questions: z.array(QuestionSchema),
});

/** In order, inside the text, and at least one from the client. */
const validMessages = ({ requestText, messages }: { requestText: string; messages: z.infer<typeof MessageSchema>[] }) =>
  messages.every((m, i) => m.start >= (messages[i - 1]?.end ?? 0) && m.end > m.start && m.end <= requestText.length) && (!messages.length || messages.some((m) => m.byClient));
export const RequestSchema = z
  .object({ requestText: z.string().trim().min(1).max(MAX_LENGTH), template: TemplateSchema.optional(), messages: z.array(MessageSchema).max(300).default([]) })
  .refine(validMessages);
export const AnalyzeResponseSchema = z.object({ originalRequest: z.string(), messages: z.array(MessageSchema).default([]), review: ReviewSchema });

export const ReconsiderSchema = z
  .object({ requestText: z.string().trim().min(1).max(MAX_LENGTH), messages: z.array(MessageSchema).max(300).default([]), title: z.string().trim().min(1).max(200), decision: Decision, quote: z.string().max(MAX_LENGTH).nullable(), note: z.string().trim().min(1).max(500) })
  .refine(validMessages);
export const ReconsiderResponseSchema = z.object({ finding: FindingSchema.nullable() });

// --- Scope changes ---

const ScopeItemSchema = z.object({
  id: z.string().max(80),
  title: z.string().trim().min(1).max(500),
  topic: TopicSchema,
  /** undecided: the client raised it but it was never agreed. */
  kind: z.enum(["included", "excluded", "undecided"]),
});
const Classification = z.enum(["existing", "new", "modified", "removed", "uncertain"]);
const ProposedChange = z.object({
  classification: Classification,
  requirement: z.string(),
  topic: TopicSchema,
  /** The scope item this request is about, or null when nothing in the scope covers it. */
  scopeItemId: z.string().nullable(),
  evidenceQuote: z.string(),
  why: z.string(),
  potentialImpact: z.string(),
  impact: Level,
  action: z.string(),
});
export const ComparisonSchema = z.object({ changes: z.array(ProposedChange) });
const ChangeSchema = ProposedChange.extend({
  id: z.string(),
  originalState: z.string(),
  offsets: z.array(z.number()),
  /** The freelancer picks these for the next scope version. */
  accepted: z.boolean(),
});

export const CompareRequestSchema = z.object({
  message: z.string().trim().min(1).max(MAX_LENGTH),
  scope: z.array(ScopeItemSchema).min(1).max(100),
});
export const CompareResponseSchema = z.object({
  mode: Mode,
  changes: z.array(ChangeSchema),
  needsReview: z.array(z.string()),
});

// --- Saved project ---

const BaselineSchema = z.object({
  version: z.number(),
  createdAt: z.string(),
  note: z.string(),
  items: z.array(ScopeItemSchema),
  /** Missing on versions saved before fingerprints existed. */
  fingerprint: z.string().optional(),
});
const ChangeReviewSchema = CompareResponseSchema.extend({
  id: z.string(),
  createdAt: z.string(),
  baselineVersion: z.number(),
  message: z.string(),
  /** null: use the generated reply. */
  reply: z.string().nullable(),
  /** The scope version this review produced, once the freelancer agreed one. */
  resultVersion: z.number().nullable(),
  /** The freelancer's own extra hours, per change. */
  hours: z.record(z.string(), z.number().min(0)).default({}),
  /** The freelancer decided to leave the agreed scope as it is. */
  declined: z.boolean().default(false),
  declinedAt: z.string().optional(),
});

export const Tone = z.enum(["professional", "friendly", "concise"]);
const EstimateSchema = z.object({
  hours: z.record(z.string(), z.number().min(0)),
  rate: z.number().min(0),
  bufferPercent: z.number().min(0),
  expenses: z.number().min(0),
  currency: z.string().max(8),
  hoursPerDay: z.number().min(0).default(8),
});
/** The user's own defaults, used for new projects. */
export const SettingsSchema = z.object({
  name: z.string().max(60).default(""),
  estimate: EstimateSchema.pick({ rate: true, currency: true, hoursPerDay: true, bufferPercent: true }).default({ rate: 0, currency: "USD", hoursPerDay: 8, bufferPercent: 0 }),
});
export const SHARE_DAYS = 14;
const SharedSections = z.array(z.object({ label: z.string(), lines: z.array(z.string()) }));
const ShareSchema = z.object({
  id: z.string(), hash: z.string(), createdAt: z.string(), expiresAt: z.string(),
  /** Exactly what the client was shown. Missing on links made by an earlier version. */
  brief: SharedSections.optional(),
  /** The agreed scope version at that time, if there was one. */
  version: z.number().nullable().optional(),
  /** Set for links kept on the server. `key` decrypts; `token` allows cancelling. */
  live: z.object({ id: z.string(), key: z.string(), token: z.string() }).optional(),
  cancelledAt: z.string().optional(),
});
const ClientResponseSchema = z.object({
  hash: z.string(),
  decision: z.enum(["approved", "changes"]),
  name: z.string().max(200),
  comment: z.string().max(4_000),
  /** Comments on single lines of the brief. */
  notes: z.array(z.object({ label: z.string().max(200), line: z.string().max(4_000), comment: z.string().max(1_000) })).max(100).optional(),
  respondedAt: z.string(),
  /** Arrived by itself and not looked at yet. */
  unread: z.boolean().optional(),
});

export const ProjectSchema = z.object({
  schema: z.literal(1),
  id: z.string().regex(/^[\w-]{1,64}$/),
  name: z.string(),
  isExample: z.boolean(),
  createdAt: z.string().optional(),
  updatedAt: z.string(),
  originalRequest: z.string(),
  /** Empty when the request is a single message. */
  messages: z.array(MessageSchema).default([]),
  template: TemplateSchema.optional(),
  /** The analysis with the user's corrections. The brief, checklist and questions here always follow from the findings; the user's edits to those live in `draft`. */
  review: ReviewSchema,
  draft: z.object({
    brief: z.array(BriefSectionSchema),
    checklist: z.array(ChecklistItemSchema),
    questions: z.array(QuestionSchema),
    tone: Tone,
    /** null: use the generated message. */
    message: z.string().nullable(),
    boundaries: z.array(BoundarySchema).default([]),
    /** decisionKey of each open decision the client has since answered. */
    settled: z.array(z.string()).default([]),
  }),
  baselines: z.array(BaselineSchema),
  changeReviews: z.array(ChangeReviewSchema),
  estimate: EstimateSchema,
  shares: z.array(ShareSchema),
  responses: z.array(ClientResponseSchema),
});

/** What a client sees. It travels in the link itself, so it holds only the reviewed draft. */
export const SharedBriefSchema = z.object({
  id: z.string(),
  name: z.string(),
  brief: SharedSections,
  createdAt: z.string(),
  expiresAt: z.string(),
});
export const ClientResponse = ClientResponseSchema;
/** A line of the server's reply about one link. */
export const LinkStateSchema = z.object({ state: z.enum(["open", "cancelled"]), data: z.string().nullable().default(null), answers: z.array(z.object({ at: z.string(), data: z.string() })) });

export type ProposedFinding = z.infer<typeof Proposed> & { replacesQuote?: string | null };
export type Extraction = { findings: ProposedFinding[] };
export type Message = z.infer<typeof MessageSchema>;
export type ReconsiderInput = z.infer<typeof ReconsiderSchema>;
export type ReconsiderResponse = z.infer<typeof ReconsiderResponseSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type Status = Finding["status"];
export type Decision = Finding["decision"];
export type Category = Finding["category"];
export type Impact = Finding["impact"];
export type BriefSection = z.infer<typeof BriefSectionSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type Boundary = z.infer<typeof BoundarySchema>;
export type ClientQuestion = z.infer<typeof QuestionSchema>;
export type Review = z.infer<typeof ReviewSchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
export type ScopeItem = z.infer<typeof ScopeItemSchema>;
export type Classification = z.infer<typeof Classification>;
export type Comparison = z.infer<typeof ComparisonSchema>;
export type Change = z.infer<typeof ChangeSchema>;
export type CompareResponse = z.infer<typeof CompareResponseSchema>;
export type Baseline = z.infer<typeof BaselineSchema>;
export type ChangeReview = z.infer<typeof ChangeReviewSchema>;
export type Tone = z.infer<typeof Tone>;
export type Estimate = z.infer<typeof EstimateSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type SharedBrief = z.infer<typeof SharedBriefSchema>;
export type Share = z.infer<typeof ShareSchema>;
export type ClientResponse = z.infer<typeof ClientResponseSchema>;
export type { Topic };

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
/** The usual group for a topic, used when the model or the user gives only a topic. */
export const CATEGORY_OF: Record<Topic, Category> = {
  deliverables: "deliverable", audience: "constraint", design: "constraint", authentication: "feature", payments: "feature", integrations: "feature",
  admin: "feature", features: "feature", content: "content_asset", platform: "constraint", performance: "constraint", budget: "constraint",
  deadline: "timeline", approval: "acceptance", revisions: "acceptance", maintenance: "responsibility", other: "other",
};
export const BOUNDARY_LABELS: Record<Boundary["kind"], string> = { assumption: "Assumptions", exclusion: "Exclusions", dependency: "Dependencies" };
export const DECISION_LABELS: Record<Decision, string> = {
  required: "Required",
  excluded: "Explicitly excluded",
  tentative: "Being considered",
  conditional: "Depends on something else",
  ambiguous: "Open to interpretation",
  conflicting: "Contradicts itself",
  unanswered: "Not answered",
};
