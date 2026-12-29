export const CHUNK_SIZE = 1200;
export const CHUNK_OVERLAP = 200;

/**
 * Splits text into overlapping chunks, preferring to cut at a paragraph, line,
 * sentence or word boundary. The overlap keeps a fact that straddles a cut
 * fully visible in at least one chunk.
 */
export function chunkText(text: string, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      const window = text.slice(start, end);
      for (const separator of ['\n\n', '\n', '. ', ' ']) {
        const cut = window.lastIndexOf(separator);
        // Ignore boundaries so early that the chunk would be tiny.
        if (cut > size / 2) {
          end = start + cut + separator.length;
          break;
        }
      }
    }
    const piece = text.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= text.length) break;
    start = end - overlap;
  }
  return chunks;
}
