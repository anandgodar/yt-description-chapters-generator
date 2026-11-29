// Timestamp parsing and formatting (contracts/input-formats.md "Timestamps", R-12).
import { durationInvalid } from '../validate/messages';

const SRT = /^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/;
const VTT = /^(?:(\d{1,2}):)?(\d{2}):(\d{2})\.(\d{3})$/;
const PLAIN = /^\[?(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)\]?$/;

function ms(h: number, m: number, s: number, frac: string): number | null {
  if (m > 59 || s > 59) return null;
  const f = frac ? Number(frac.padEnd(3, '0')) : 0;
  return ((h * 60 + m) * 60 + s) * 1000 + f;
}

/** Any accepted timestamp form → ms, or null. */
export function parseTimestamp(text: string): number | null {
  let m = SRT.exec(text);
  if (m) return ms(Number(m[1]), Number(m[2]), Number(m[3]), m[4]!);
  m = VTT.exec(text);
  if (m) return ms(m[1] ? Number(m[1]) : 0, Number(m[2]), Number(m[3]), m[4]!);
  m = PLAIN.exec(text);
  if (m) {
    if ((text.startsWith('[') !== text.endsWith(']'))) return null;
    const hours = m[1] ? Number(m[1]) : 0;
    return ms(hours, Number(m[2]), Number(m[3]), '');
  }
  return null;
}

/** Floor to whole seconds; M:SS below one hour, H:MM:SS from one hour (FR-012). */
export function formatTimestamp(totalMs: number): string {
  const total = Math.floor(totalMs / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Duration field: null when empty, `{ ms }` when valid, `{ error }` otherwise. */
export function parseDuration(text: string): { ms: number } | { error: string } | null {
  const t = text.trim();
  if (t === '') return null;
  const m = PLAIN.exec(t);
  const value = m ? parseTimestamp(t) : null;
  return value === null ? { error: durationInvalid() } : { ms: value };
}
