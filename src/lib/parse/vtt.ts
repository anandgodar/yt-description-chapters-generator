// WebVTT parser (contracts/input-formats.md "WebVTT", R-7 rolling de-duplication).
import { parseTimestamp } from './timestamp';
import { blocks, joinText, type RawParse, type RawSegment } from './common';
import { couldNotRead, errBadTimingVtt, errNoCues } from '../validate/messages';

const VTT_TIME = /^(?:\d{1,2}:)?\d{2}:\d{2}\.\d{3}$/;
const TIMING = /^\s*(\S+)\s+-->\s+(\S+)/;
const ENTITIES: Record<string, string> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&lrm;': '‎', '&rlm;': '‏',
};

function time(t: string): number | null {
  return VTT_TIME.test(t) ? parseTimestamp(t) : null;
}

/** Strip every tag first, then decode entities, so `&lt;` never becomes a tag. */
function cleanLine(line: string): string {
  return line.replace(/<[^>]*>/g, '').replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, (e) => ENTITIES[e]!);
}

export function parseVtt(text: string): RawParse {
  const segments: RawSegment[] = [];
  let removed = 0;
  let prevLast: string | null = null;
  const all = blocks(text);
  for (let bi = 0; bi < all.length; bi++) {
    const block = all[bi]!;
    if (bi === 0 && block[0]!.text.startsWith('WEBVTT')) continue; // header block
    const head = block[0]!.text;
    if (/^(NOTE|STYLE|REGION)(\s|$)/.test(head)) continue;
    const ti = block.findIndex((l) => l.text.includes('-->'));
    if (ti < 0 || ti > 1) continue;
    const timing = block[ti]!;
    const m = TIMING.exec(timing.text);
    const a = m ? m[1]! : timing.text.split('-->')[0]!.trim();
    const b = m ? m[2]! : (timing.text.split('-->')[1] ?? '').trim().split(/\s+/)[0] ?? '';
    const start = time(a);
    const end = time(b);
    if (start === null || end === null) {
      const bad = start === null ? a : b;
      return { ok: false, error: { code: 'bad-timing', line: timing.line, message: couldNotRead(errBadTimingVtt(timing.line, bad)) } };
    }
    let lines = block.slice(ti + 1).map((l) => cleanLine(l.text).trim()).filter((l) => l !== '');
    if (lines.length > 0 && prevLast !== null && lines[0] === prevLast) {
      lines = lines.slice(1);
      removed++;
    }
    if (lines.length > 0) prevLast = lines[lines.length - 1]!;
    const body = joinText(lines);
    if (body === '') continue;
    segments.push({ inputLine: block[0]!.line, startMs: start, endMs: end, text: body });
  }
  if (segments.length === 0) {
    return { ok: false, error: { code: 'no-cues', line: null, message: couldNotRead(errNoCues('WebVTT')) } };
  }
  const notes = removed > 0 ? [`Rolling captions: ${removed} repeated ${removed === 1 ? 'line was' : 'lines were'} removed.`] : [];
  return { ok: true, segments, notes };
}
