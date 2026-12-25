import type { BriefSection, ChecklistItem, ClientQuestion } from "./types";

export const sectionText = (s: BriefSection) =>
  `## ${s.label}\n${s.fields.filter((f) => f.value.trim()).map((f) => `- ${f.value.trim()}`).join("\n")}`;

export const briefText = (brief: BriefSection[]) => `# Draft brief\n\n${brief.map(sectionText).join("\n\n")}`;

export const checklistText = (items: ChecklistItem[]) =>
  `# Deliverables checklist\n\n${items.filter((i) => i.text.trim()).map((i) => `- [${i.checked ? "x" : " "}] ${i.text.trim()}`).join("\n") || "No confirmed deliverables yet."}`;

export const questionsText = (questions: ClientQuestion[]) =>
  `Before we start, could you help us with these points?\n\n${questions.filter((q) => q.question.trim()).map((q, i) => `${i + 1}. ${q.question.trim()}`).join("\n")}`;

export const fullText = (brief: BriefSection[], checklist: ChecklistItem[], questions: ClientQuestion[]) =>
  [briefText(brief), checklistText(checklist), `# Questions for the client\n\n${questionsText(questions)}`].join("\n\n") + "\n";
