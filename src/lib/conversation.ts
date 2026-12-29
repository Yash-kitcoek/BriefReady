import type { Message } from "./types";

type Part = { from: string; at: string | null; time: number | null; lines: string[] };
export type Conversation = { text: string; messages: Omit<Message, "byClient">[] };

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
/** WhatsApp exports: "12/01/27, 10:15 am - Priya: text" on Android, "[12/01/27, 10:15:03 AM] Priya: text" on iPhone. */
const STAMP = /^\u200e?\[?(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s?([ap])\.?m\.?)?\]?\s*(?:[-–]\s*)?(.*)$/i;
/** "Day 2: text", "10 January 2027, Priya: text". */
const LABEL = new RegExp(String.raw`^((?:day|message) \d{1,3}|(?:\d{1,2}(?:st|nd|rd|th)? (?:${MONTHS})|(?:${MONTHS}) \d{1,2}(?:st|nd|rd|th)?)(?:,? \d{4})?)(?:\s*[,–-]\s*([^:]{1,40}))?:\s*(.*)$`, "i");
const EMAIL_FROM = /^from:\s*(.+)$/i;
const EMAIL_HEADER = /^(sent|date|to|cc|subject|reply-to):\s*(.*)$/i;

const show = (time: number) => new Date(time).toLocaleString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** 3/4/27 is 3 April in India and 4 March in the US. Impossible months decide it, then the order of the messages, then day first. */
function readStamps(stamps: RegExpMatchArray[]): number[] {
  const read = (monthFirst: boolean) => stamps.map(([, a, b, year, hour, minute, half]) => {
    const [day, month] = monthFirst ? [b, a] : [a, b];
    const h = half ? (Number(hour) % 12) + (half.toLowerCase() === "p" ? 12 : 0) : Number(hour);
    return Number(month) > 12 ? NaN : Date.UTC(Number(year) + (year.length === 2 ? 2000 : 0), Number(month) - 1, Number(day), h, Number(minute));
  });
  const ok = (times: number[]) => times.every((t, i) => !Number.isNaN(t) && (!i || t >= times[i - 1]));
  const [dayFirst, monthFirst] = [read(false), read(true)];
  return ok(dayFirst) || (!ok(monthFirst) && !dayFirst.some(Number.isNaN)) ? dayFirst : monthFirst;
}

/** Splits a pasted chat or email thread into messages, oldest first. Null when the text is one message. */
export function parseConversation(raw: string): Conversation | null {
  const parts: Part[] = [];
  const stamped: { part: Part; match: RegExpMatchArray }[] = [];
  let inHeaders = false;

  for (const line of raw.trim().split(/\r?\n/)) {
    const stamp = line.match(STAMP);
    const label = line.match(LABEL);
    const from = line.match(EMAIL_FROM);
    const header: RegExpMatchArray | null = inHeaders ? line.match(EMAIL_HEADER) : null;
    if (stamp) {
      const [, sender, text] = stamp[7].match(/^\u200e?([^:]{1,60}):\s?(.*)$/) ?? [null, "", ""];
      const part: Part = { from: sender.trim(), at: null, time: null, lines: [text] };
      parts.push(part);
      stamped.push({ part, match: stamp });
    } else if (label) {
      const time = /\d{4}/.test(label[1]) ? Date.parse(`${label[1].replace(/(\d)(st|nd|rd|th)/i, "$1")} UTC`) : /^(day|message)/i.test(label[1]) ? Number(label[1].match(/\d+/)![0]) : NaN;
      parts.push({ from: label[2]?.trim() || "Client", at: label[1], time: Number.isNaN(time) ? null : time, lines: [label[3]] });
    } else if (from) {
      parts.push({ from: from[1].replace(/<[^>]*>|"/g, "").trim() || from[1].trim(), at: null, time: null, lines: [] });
      inHeaders = true;
      continue;
    } else if (header) {
      const part = parts.at(-1)!;
      const time = /^(sent|date)$/i.test(header[1]) ? Date.parse(header[2]) : NaN;
      if (/^(sent|date)$/i.test(header[1])) Object.assign(part, { at: header[2].slice(0, 40), time: Number.isNaN(time) ? null : time });
      continue;
    } else if (!parts.length) {
      return null; // Real text before the first header: this is one message that happens to contain dates.
    } else parts.at(-1)!.lines.push(line);
    inHeaders = false;
  }

  readStamps(stamped.map((s) => s.match)).forEach((time, i) => {
    if (!Number.isNaN(time)) Object.assign(stamped[i].part, { time, at: show(time) });
  });

  const said = parts
    .map((p) => ({ ...p, text: p.lines.join("\n").trim() }))
    // WhatsApp's own notices have no sender.
    .filter((p) => p.from && p.text && !/^\u200e?<(media|image|video|audio|sticker|document) omitted>$/i.test(p.text));
  if (said.length < 2) return null;
  // Email threads are often pasted newest first.
  if (said.every((p) => p.time !== null)) said.sort((a, b) => a.time! - b.time!);

  let text = "";
  const messages = said.map((p) => {
    if (text) text += "\n\n";
    const start = text.length;
    text += p.text;
    return { from: p.from.slice(0, 80), at: p.at, start, end: text.length };
  });
  return { text, messages };
}

/** Which message holds this position, or -1. */
export const messageAt = (messages: Pick<Message, "start" | "end">[], offset: number) => messages.findIndex((m) => offset >= m.start && offset < m.end);

/** What the client wrote, without the freelancer's side. */
export const clientText = (text: string, messages: Message[]) => (messages.length ? messages.filter((m) => m.byClient).map((m) => text.slice(m.start, m.end)).join("\n\n") : text);

export const messageName = (messages: Message[], index: number) => [`message ${index + 1}`, messages[index].from, messages[index].at].filter(Boolean).join(", ");
