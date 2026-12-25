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
