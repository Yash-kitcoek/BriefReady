type TopicInfo = {
  label: string;
  /** One project has one answer for this topic, so its open findings are one decision. */
  single: boolean;
  why: string;
  risk: string;
};

/** The documented project checklist. Potential risks shown without AI come only from here. */
export const TOPICS = {
  deliverables: { label: "Deliverables", single: false, why: "The quote and the finish line both depend on what is delivered.", risk: "You price one set of pages or files and the client expects another." },
  audience: { label: "Audience", single: true, why: "Who uses it shapes content, design and features.", risk: "The result suits you or the client, not the people it is for." },
  design: { label: "Design direction", single: true, why: "Taste is personal and hard to price without references.", risk: "Design rounds repeat because nobody agreed what good looks like." },
  authentication: { label: "Login and accounts", single: true, why: "Accounts add screens, security work and support.", risk: "Password reset, roles or social login turn up after you have quoted." },
  payments: { label: "Payments", single: true, why: "Payments bring a provider, fees, refunds and testing.", risk: "Provider setup and approval can delay launch, and refunds or taxes may be assumed." },
  integrations: { label: "Integrations", single: false, why: "Work depends on another company's system and access to it.", risk: "Missing accounts or limited APIs block work after the price is fixed." },
  admin: { label: "Admin and inventory", single: false, why: "Tools for running the business are often as large as the public site.", risk: "A second application is expected inside the price of the first." },
  features: { label: "Functionality", single: false, why: "Each function needs its own design, build and testing.", risk: "The client assumes behaviour that was never priced." },
  content: { label: "Content and assets", single: true, why: "Work stalls when text, images or logos are not ready.", risk: "You wait for material, or end up writing it unpaid." },
  platform: { label: "Platform and devices", single: false, why: "Platform choices decide tools, testing and running costs.", risk: "The finished work does not run where the client expects it." },
  performance: { label: "Speed and scale", single: true, why: "Speed or scale with no number cannot be tested.", risk: "The client can say it is too slow and nobody can settle it." },
  budget: { label: "Budget", single: true, why: "Budget decides how much of the request is realistic.", risk: "You spend time on a proposal the client cannot accept." },
  deadline: { label: "Delivery date", single: true, why: "The date sets the order of work and what has to wait.", risk: "The client plans around a date you never agreed to." },
  approval: { label: "Approval", single: true, why: "Someone has to say when the work is finished.", risk: "Changes keep arriving and the final payment waits." },
  revisions: { label: "Revision limit", single: true, why: "Each round of changes costs time.", risk: "Unlimited changes are assumed to be included." },
  maintenance: { label: "Support after launch", single: true, why: "Hosting, updates and fixes continue after delivery.", risk: "Free ongoing support is assumed." },
  other: { label: "Other", single: false, why: "The request raises it without settling it.", risk: "You and the client may each assume a different answer." },
} satisfies Record<string, TopicInfo>;

export type Topic = keyof typeof TOPICS;

/** Functional: what it does. Non-functional: how it should look, run or perform. Terms: what surrounds the work. */
export const REQUIREMENT_TYPES = { functional: "Functional", quality: "Non-functional", terms: "Project terms" };
export type RequirementType = keyof typeof REQUIREMENT_TYPES;
const QUALITY: Topic[] = ["design", "audience", "platform", "performance"];
const TERMS: Topic[] = ["content", "budget", "deadline", "approval", "revisions", "maintenance", "other"];
export const typeOf = (topic: Topic): RequirementType => (QUALITY.includes(topic) ? "quality" : TERMS.includes(topic) ? "terms" : "functional");
export const TOPIC_KEYS = Object.keys(TOPICS) as [Topic, ...Topic[]];
