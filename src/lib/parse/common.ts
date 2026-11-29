// Shared parser helpers.
import type { ParseError } from '../types';

export interface RawSegment {
  readonly inputLine: number;
  readonly startMs: number | null;
  readonly endMs: number | null;
  readonly text: string;
  /** Label for untimed segments (`line N`, `paragraph N`). */
  readonly untimedLabel?: string;
}

export type RawParse =
  | { ok: true; segments: RawSegment[]; notes: string[] }
  | { ok: false; error: ParseError };

/** Lines with their 1-based numbers, split into blank-line separated blocks. */
export function blocks(text: string): { line: number; text: string }[][] {
  const out: { line: number; text: string }[][] = [];
  let cur: { line: number; text: string }[] = [];
  text.split('\n').forEach((t, i) => {
    if (t.trim() === '') {
      if (cur.length) out.push(cur);
      cur = [];
    } else cur.push({ line: i + 1, text: t });
  });
  if (cur.length) out.push(cur);
  return out;
}

export function joinText(lines: readonly string[]): string {
  return lines.join(' ').replace(/\s+/g, ' ').trim();
}
