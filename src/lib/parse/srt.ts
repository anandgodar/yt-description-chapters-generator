// SRT parser (contracts/input-formats.md "SRT").
import { parseTimestamp } from './timestamp';
import { blocks, joinText, type RawParse, type RawSegment } from './common';
import { couldNotRead, errBadTimingSrt, errNoCues } from '../validate/messages';

const SRT_TIME = /^\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}$/;
const TIMING = /^\s*(\S+)\s*-->\s*(\S+)/;
const TAGS = /<\/?(?:i|b|u|font)\b[^>]*>|\{\\an\d\}/gi;

function time(t: string): number | null {
  return SRT_TIME.test(t) ? parseTimestamp(t) : null;
}

export function parseSrt(text: string): RawParse {
  const segments: RawSegment[] = [];
  for (const block of blocks(text)) {
    const ti = block.findIndex((l) => l.text.includes('-->'));
    if (ti < 0) continue;
    const timing = block[ti]!;
    const m = TIMING.exec(timing.text);
    const a = m ? m[1]! : timing.text.split('-->')[0]!.trim();
    const b = m ? m[2]! : (timing.text.split('-->')[1] ?? '').trim();
    const start = time(a);
    const end = time(b);
    if (start === null || end === null) {
      const bad = start === null ? a : b;
      return { ok: false, error: { code: 'bad-timing', line: timing.line, message: couldNotRead(errBadTimingSrt(timing.line, bad)) } };
    }
    const body = joinText(block.slice(ti + 1).map((l) => l.text.replace(TAGS, '')));
    if (body === '') continue;
    segments.push({ inputLine: ti > 0 ? block[0]!.line : timing.line, startMs: start, endMs: end, text: body });
  }
  if (segments.length === 0) {
    return { ok: false, error: { code: 'no-cues', line: null, message: couldNotRead(errNoCues('SRT')) } };
  }
  return { ok: true, segments, notes: [] };
}
