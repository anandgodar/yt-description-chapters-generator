// Byte, character and grapheme counting (R-4).

/** UTF-8 byte length by a code-point walk (no allocation). Lone surrogates count as U+FFFD (3 bytes). */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) { bytes += 4; i++; } else bytes += 3;
    } else bytes += 3;
  }
  return bytes;
}

/** "Characters" = UTF-16 code units (R-4). */
export function charCount(text: string): number {
  return text.length;
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

/** 1-based line and grapheme-cluster character of a UTF-16 offset. */
export function graphemePosition(text: string, offset: number): { line: number; char: number } {
  const before = text.slice(0, offset);
  const lineStart = before.lastIndexOf('\n') + 1;
  const line = before.split('\n').length;
  let char = 1;
  for (const _ of graphemes.segment(text.slice(lineStart, offset))) char++;
  return { line, char };
}

/** Number of grapheme clusters. */
export function graphemeCount(text: string): number {
  let n = 0;
  for (const _ of graphemes.segment(text)) n++;
  return n;
}
