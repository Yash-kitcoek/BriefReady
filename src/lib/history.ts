import { CLASSIFICATION_LABELS, KIND_NOTE } from "./compare";
import { messageAt, messageName } from "./conversation";
import { shortPrint } from "./fingerprint";
import { DECISION_LABELS, type Project } from "./types";

export type Entry = { at: string | null; title: string; who: string; lines: string[] };

const corrections = ({ review }: Project) => [
  ...review.findings.filter((f) => f.was).map((f) => `Corrected by the freelancer: ${f.title}, ${DECISION_LABELS[f.decision].toLowerCase()} (the analysis said: ${DECISION_LABELS[f.was!.decision].toLowerCase()})`),
  ...review.findings.filter((f) => f.added).map((f) => `Added by the freelancer: ${f.title}`),
  ...(review.rejected ?? []).map((f) => `Taken out by the freelancer: ${f.title}`),
];

/** Everything the project has recorded, oldest first. Names of clients are as typed on the review page, not verified. */
export function history(p: Project): Entry[] {
  const count = (status: string) => p.review.findings.filter((f) => f.status === status).length;
  const entries: Entry[] = [
    {
      at: p.createdAt ?? null, who: "Client", title: "Request received and analysed",
      lines: [...(p.messages.length ? [`Conversation of ${p.messages.length} messages, ${p.messages.filter((m) => m.byClient).length} from the client.`, ...p.review.findings.flatMap((f) => (f.replaces ?? []).map((r) => `${f.title}: “${r.quote}” was replaced by “${f.evidenceQuote}” (${messageName(p.messages, messageAt(p.messages, f.offsets.at(-1)!))})`))] : []), `“${p.originalRequest.length > 240 ? `${p.originalRequest.slice(0, 240)}...` : p.originalRequest}”`, `Latest analysis: ${count("confirmed")} confirmed, ${count("unclear")} unclear, ${count("missing")} missing. ${p.review.mode === "ai" ? "Read by AI, checked by code." : "Basic keyword scan, not AI."}`, ...corrections(p)],
    },
    ...p.shares.map((s): Entry => ({ at: s.createdAt, who: "You", title: "Brief shared with the client", lines: [`Copy ${p.shares.indexOf(s) + 1}${s.version ? ` of scope version ${s.version}` : ""}. The link works until ${s.expiresAt.slice(0, 10)}.`] })),
    ...p.shares.flatMap((s, i): Entry[] => (s.cancelledAt ? [{ at: s.cancelledAt, who: "You", title: `Review link of copy ${i + 1} cancelled`, lines: [] }] : [])),
    ...p.responses.map((r): Entry => ({ at: r.respondedAt, who: `${r.name} (name typed by the client)`, title: `${r.decision === "approved" ? "Client approved the brief" : "Client asked for changes"}${p.shares.some((s) => s.hash === r.hash) ? `, copy ${p.shares.findIndex((s) => s.hash === r.hash) + 1}` : ""}`, lines: [...(r.comment ? [`“${r.comment}”`] : []), ...(r.notes ?? []).map((n) => `On ${n.label}, “${n.line.split("\n")[0]}”: “${n.comment}”`)] })),
    ...p.baselines.map((b): Entry => ({
      at: b.createdAt, who: "You", title: `Scope version ${b.version} saved`,
      lines: [b.note, ...b.items.map((i) => `${i.title}${KIND_NOTE[i.kind]}`), b.fingerprint ? `Fingerprint: ${shortPrint(b.fingerprint)}` : ""].filter(Boolean),
    })),
    ...p.changeReviews.map((r): Entry => ({
      at: r.createdAt, who: "Client", title: "New message compared with the scope",
      lines: [`“${r.message}”`, ...r.changes.map((c) => `${CLASSIFICATION_LABELS[c.classification]}: ${c.requirement}`), r.resultVersion ? `Agreed changes became version ${r.resultVersion}.` : r.declined ? "" : "No decision recorded yet."].filter(Boolean),
    })),
    ...p.changeReviews.flatMap((r): Entry[] => (r.declined && r.declinedAt ? [{ at: r.declinedAt, who: "You", title: `Changes turned down, version ${r.baselineVersion} kept`, lines: [] }] : [])),
  ];
  return entries.sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
}

// The text is also read by the client, so "You" would be wrong there.
const time = (iso: string | null) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "Date not recorded");
export const historyText = (p: Project) =>
  `# History\n\n${history(p).map((e) => `## ${time(e.at)}: ${e.title}\n- By: ${e.who === "You" ? "Freelancer" : e.who}${e.lines.map((l) => `\n- ${l.replace(/\s*\n\s*/g, " ")}`).join("")}`).join("\n\n")}`;
