// Input checks and format detection (R-7, contracts/input-formats.md).
import type { ParseError, TranscriptFormat } from '../types';
import { RULES } from '../rules';
import { wordTokens } from '../text/tokenize';
import { couldNotRead, errEmpty, errNotText, errTooLarge, errUtf16 } from '../validate/messages';

/** Plain-text timestamp (M:SS, MM:SS, H:MM:SS, HH:MM:SS, optional brackets). */
export const PLAIN_TS = '\\[?(?:\\d{1,2}:)?[0-5]?\\d:[0-5]\\d\\]?';
const CHAPTER_LINE = new RegExp(`^\\s*(${PLAIN_TS})\\s+(.+)$`);
const TIMED_LINE = new RegExp(`^\\s*(${PLAIN_TS})(?:\\s+(.*))?$`);
const SRT_ARROW = /^\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}/;

export function matchChapterLine(line: string): { time: string; rest: string } | null {
  const m = CHAPTER_LINE.exec(line);
  return m ? { time: m[1]!, rest: m[2]! } : null;
}

export function matchTimedLine(line: string): { time: string; rest: string } | null {
  const m = TIMED_LINE.exec(line);
  return m ? { time: m[1]!, rest: m[2] ?? '' } : null;
}

export function checkInputSize(byteLength: number): ParseError | null {
  const limit = RULES.maxInputBytes.value;
  return byteLength > limit ? { code: 'too-large', line: null, message: errTooLarge(byteLength, limit) } : null;
}

/** UTF-16 file check on raw bytes: BOM FF FE / FE FF, or >= 40% 0x00 in the first 512 bytes. */
export function checkFileEncoding(head: Uint8Array): ParseError | null {
  const err: ParseError = { code: 'utf16', line: null, message: errUtf16() };
  if (head.length >= 2 && ((head[0] === 0xff && head[1] === 0xfe) || (head[0] === 0xfe && head[1] === 0xff))) return err;
  const n = Math.min(head.length, 512);
  if (n === 0) return null;
  let zeros = 0;
  for (let i = 0; i < n; i++) if (head[i] === 0) zeros++;
  return zeros * 100 >= n * 40 ? err : null;
}

/** Content checks on normalised text: empty, U+0000, > 1% U+FFFD. */
export function checkText(text: string): ParseError | null {
  if (text.trim() === '') return { code: 'empty', line: null, message: couldNotRead(lower(errEmpty())) };
  let bad = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 0) return { code: 'not-text', line: null, message: couldNotRead(lower(errNotText())) };
    if (c === 0xfffd) bad++;
  }
  if (bad * 100 > text.length) return { code: 'not-text', line: null, message: couldNotRead(lower(errNotText())) };
  return null;
}

function lower(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/** R-7 detection order on normalised text. */
export function detectFormat(text: string): TranscriptFormat {
  const lines = text.split('\n');
  if (lines[0]!.startsWith('WEBVTT')) return 'vtt';
  if (lines.some((l) => SRT_ARROW.test(l.trim()))) return 'srt';
  const nonEmpty = lines.filter((l) => l.trim() !== '');
  const isChapterList = nonEmpty.length > 0 && nonEmpty.every((l) => {
    const m = matchChapterLine(l);
    if (!m) return false;
    const words = wordTokens(m.rest).length;
    return words >= 1 && words <= 10;
  });
  if (isChapterList) return 'chapter-list';
  if (lines.some((l) => matchTimedLine(l) !== null)) return 'plain-timed';
  return 'plain-untimed';
}
