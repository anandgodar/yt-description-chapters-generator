// Plain-text parsers: timed (with untimed preamble) and untimed (paragraphs or lines).
import { parseTimestamp } from './timestamp';
import { matchTimedLine } from './detect';
import { blocks, joinText, type RawSegment } from './common';

export function parsePlainTimed(text: string): RawSegment[] {
  const out: { inputLine: number; startMs: number | null; lines: string[] }[] = [];
  let cur: { inputLine: number; startMs: number | null; lines: string[] } | null = null;
  text.split('\n').forEach((line, i) => {
    const m = matchTimedLine(line);
    const ms = m ? parseTimestamp(m.time) : null;
    if (m && ms !== null) {
      cur = { inputLine: i + 1, startMs: ms, lines: m.rest.trim() ? [m.rest] : [] };
      out.push(cur);
    } else if (line.trim() !== '') {
      if (!cur) {
        cur = { inputLine: i + 1, startMs: null, lines: [] };
        out.push(cur);
      }
      cur.lines.push(line);
    }
  });
  return out.map((s) => ({
    inputLine: s.inputLine, startMs: s.startMs, endMs: null, text: joinText(s.lines),
    ...(s.startMs === null ? { untimedLabel: `line ${s.inputLine}` } : {}),
  }));
}

export function parsePlainUntimed(text: string): RawSegment[] {
  const paras = blocks(text);
  if (paras.length === 1) {
    return paras[0]!.map((l) => ({ inputLine: l.line, startMs: null, endMs: null, text: joinText([l.text]), untimedLabel: `line ${l.line}` }));
  }
  return paras.map((p, i) => ({
    inputLine: p[0]!.line, startMs: null, endMs: null, text: joinText(p.map((l) => l.text)), untimedLabel: `paragraph ${i + 1}`,
  }));
}
