const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Every place the quote appears as whole words. "form" inside "platform" is not evidence. */
export function findOffsets(text: string, quote: string): number[] {
  const offsets: number[] = [];
  if (!quote) return offsets;
  for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + 1)) {
    const end = i + quote.length;
    const cutsStart = isWord(text[i - 1]) && isWord(quote[0]);
    const cutsEnd = isWord(text[end]) && isWord(quote.at(-1));
    if (!cutsStart && !cutsEnd) offsets.push(i);
  }
  return offsets;
}

// One character for one character, so positions stay valid in the original text.
const plain = (s: string) => s.replace(/[\u2010-\u2015\u2212]/g, "-").replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u00A0\u2007\u202F]/g, " ");

/** Models swap in typographic hyphens, quotes and spaces. Returns the client's own characters, or null if the words are not there. */
export function clientQuote(text: string, quote: string): string | null {
  const at = findOffsets(plain(text), plain(quote))[0];
  return at === undefined ? null : text.slice(at, at + quote.length);
}

/** A point the user added has no client words, and says so wherever it appears. */
export const quoted = (f: { title: string; evidenceQuote: string | null }) => (f.evidenceQuote ? `${f.title}: "${f.evidenceQuote}"` : `${f.title} (added by the freelancer, not in the client's message)`);

type Range = { id: string; start: number; end: number; tone: string };
export type Segment = { text: string; ids: string[]; tone: string | null };

/** Cuts text at every quote boundary so overlapping quotes can all be highlighted. Later tones win. */
export function segment(text: string, ranges: Range[], toneOrder: string[]): Segment[] {
  const cuts = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((start, i) => {
    const covering = ranges.filter((r) => r.start <= start && r.end >= cuts[i + 1]);
    const tones = covering.map((r) => r.tone).sort((a, b) => toneOrder.indexOf(b) - toneOrder.indexOf(a));
    return { text: text.slice(start, cuts[i + 1]), ids: covering.map((r) => r.id), tone: tones[0] ?? null };
  });
}
