// Input normalisation and comparison keys (research, "Shared definitions").

/** Strip one leading BOM, CRLF/CR → LF, NFC. */
export function normalizeInput(text: string): string {
  let t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  t = t.replace(/\r\n?/g, '\n');
  return t.normalize('NFC');
}

/** NFC, typographic apostrophes → `'`, simple lower case (never locale-aware, never case folding). */
export function comparisonKey(token: string): string {
  return token.normalize('NFC').replace(/[‘’]/g, "'").toLowerCase();
}

/** Join caption line breaks and runs of whitespace into single spaces, trimmed. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
