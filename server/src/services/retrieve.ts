/** Documents up to this size are sent to the model whole. */
export const FULL_CONTEXT_CHARS = 16_000;
export const TOP_K = 8;

const STOP_WORDS = new Set(
  'a an and are as at be by can do does for from how i in is it of on or our that the their this to was we what when where which who why will with you your'.split(
    ' ',
  ),
);

export function tokenize(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => !STOP_WORDS.has(w))
    // Crude plural stemming so that "leaves" matches "leave".
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

export interface Passage {
  index: number;
  text: string;
}

/** Ranks passages against the question with Okapi BM25. */
export function rankPassages(question: string, passages: Passage[], limit = TOP_K): Passage[] {
  const k1 = 1.5;
  const b = 0.75;
  const terms = [...new Set(tokenize(question))];
  const docs = passages.map((p) => tokenize(p.text));
  const avgLength = docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1);
  const frequency = new Map(terms.map((t) => [t, docs.filter((d) => d.includes(t)).length]));

  return passages
    .map((passage, i) => {
      let score = 0;
      for (const term of terms) {
        const tf = docs[i].filter((w) => w === term).length;
        if (!tf) continue;
        const n = frequency.get(term)!;
        const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
        score += (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * docs[i].length) / (avgLength || 1)));
      }
      return { passage, score };
    })
    .filter((r) => r.score > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((r) => r.passage);
}

export function selectContext(question: string, passages: Passage[]): Passage[] {
  const total = passages.reduce((sum, p) => sum + p.text.length, 0);
  if (total <= FULL_CONTEXT_CHARS) return passages;

  const ranked = rankPassages(question, passages);
  // No keyword overlap (e.g. "summarise this"): fall back to the opening sections.
  if (!ranked.length) return passages.slice(0, TOP_K);
  return ranked.sort((a, b) => a.index - b.index);
}
