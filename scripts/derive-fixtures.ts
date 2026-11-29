// Deterministically writes the 10 derived fixtures of research R-15 into
// tests/fixtures/transcripts/derived/, plus manifest.json with the expected cue count and the
// first/last cue start/end times. Times come from the real source files read with a small regex
// reader in this script (never the app's parser). Run: `npm run fixtures`. A second run must
// produce no git diff.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'tests/fixtures/transcripts';
const OUT = join(SRC, 'derived');

interface Cue { startMs: number; endMs: number; lines: string[] }

function readSrt(file: string): Cue[] {
  const text = readFileSync(join(SRC, file), 'utf8').replace(/\r\n?/g, '\n');
  const cues: Cue[] = [];
  for (const block of text.split(/\n{2,}/)) {
    const lines = block.split('\n').filter((l) => l.trim() !== '');
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const m = /^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})/.exec(lines[ti]!);
    if (!m) throw new Error(`bad timing in ${file}: ${lines[ti]}`);
    const t = (h: string, mi: string, s: string, ms: string) => ((+h * 60 + +mi) * 60 + +s) * 1000 + +ms;
    cues.push({ startMs: t(m[1]!, m[2]!, m[3]!, m[4]!), endMs: t(m[5]!, m[6]!, m[7]!, m[8]!), lines: lines.slice(ti + 1) });
  }
  return cues;
}

const p2 = (n: number) => String(n).padStart(2, '0');
const p3 = (n: number) => String(n).padStart(3, '0');
function hms(ms: number, sep: string): string {
  const h = Math.floor(ms / 3_600_000), m = Math.floor(ms / 60_000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${p2(h)}:${p2(m)}:${p2(s)}${sep}${p3(ms % 1000)}`;
}
function ms_(ms: number): string { // MM:SS.mmm (hourless)
  const m = Math.floor(ms / 60_000), s = Math.floor(ms / 1000) % 60;
  return `${p2(m)}:${p2(s)}.${p3(ms % 1000)}`;
}
function plainTs(ms: number, pad: boolean): string { // M:SS / H:MM:SS, floored
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60;
  if (h > 0) return `${h}:${p2(m)}:${p2(s)}`;
  return `${pad ? p2(m) : m}:${p2(s)}`;
}

function srt(cues: Cue[], numbers = true): string {
  return cues.map((c, i) => [...(numbers ? [String(i + 1)] : []), `${hms(c.startMs, ',')} --> ${hms(c.endMs, ',')}`, ...c.lines].join('\n')).join('\n\n') + '\n';
}

interface Expect { cues: number; first: { startMs: number | null; endMs: number | null }; last: { startMs: number | null; endMs: number | null } }
const manifest: Record<string, Expect & { source: string; transformation: string }> = {};

function sortedByStart(cues: Cue[]): Cue[] {
  return cues.map((c, i) => ({ c, i })).sort((a, b) => a.c.startMs - b.c.startMs || a.i - b.i).map((x) => x.c);
}
function record(name: string, source: string, transformation: string, cues: Cue[]): void {
  const s = sortedByStart(cues);
  manifest[name] = {
    source, transformation, cues: s.length,
    first: { startMs: s[0]!.startMs, endMs: s[0]!.endMs },
    last: { startMs: s[s.length - 1]!.startMs, endMs: s[s.length - 1]!.endMs },
  };
}
function write(name: string, text: string): void {
  writeFileSync(join(OUT, name), text);
}

const ep01 = readSrt('spec-kit-ep01.srt');
const ep03 = readSrt('spec-kit-ep03.srt');
mkdirSync(OUT, { recursive: true });

// 1. ep01-hourless.vtt
{
  const t = 'WebVTT with hourless MM:SS.mmm times and dot separator';
  const body = ep01.map((c) => `${ms_(c.startMs)} --> ${ms_(c.endMs)}\n${c.lines.join('\n')}`).join('\n\n');
  write('ep01-hourless.vtt', `WEBVTT\n\nNOTE derived fixture. Source: spec-kit-ep01.srt. Transformation: ${t}.\n\n${body}\n`);
  record('ep01-hourless.vtt', 'spec-kit-ep01.srt', t, ep01);
}

// 2. ep03-styled.vtt
{
  const t = 'WebVTT with STYLE/REGION/NOTE blocks, cue ids, cue settings, <v>/<c>/<i>/timestamp tags, and entities (&amp; for "and" in cue 3, &nbsp; for one space in every 7th cue, &lrm;/&rlm; in cue 5, &lt;/&gt; in cue 9)';
  const cues = ep03.map((c, i) => {
    let lines = c.lines.slice();
    if (i % 7 === 0) lines = lines.map((l, j) => (j === 0 ? l.replace(' ', '&nbsp;') : l));
    if (i === 2) lines = lines.map((l) => l.replace(/\band\b/, '&amp;'));
    if (i === 4) lines[0] = `&lrm;${lines[0]}&rlm;`;
    if (i === 8) lines[lines.length - 1] = `${lines[lines.length - 1]} &lt;3 &gt;`;
    if (i % 5 === 1) lines[0] = `<v Anand>${lines[0]}</v>`;
    if (i % 5 === 2) lines[0] = `<c.yellow>${lines[0]}</c>`;
    if (i % 5 === 3) lines[0] = `<i>${lines[0]}</i>`;
    if (i % 5 === 4) {
      const mid = c.startMs + Math.floor((c.endMs - c.startMs) / 2);
      const words = lines[0]!.split(' ');
      const h = Math.ceil(words.length / 2);
      lines[0] = `${words.slice(0, h).join(' ')} <${hms(mid, '.')}>${words.slice(h).join(' ')}`;
    }
    const settings = i % 3 === 0 ? ' align:start position:10% line:90%' : '';
    return `cue-${i + 1}\n${hms(c.startMs, '.')} --> ${hms(c.endMs, '.')}${settings}\n${lines.join('\n')}`;
  });
  const header = [
    'WEBVTT - styled derived fixture',
    '',
    `NOTE derived fixture. Source: spec-kit-ep03.srt. Transformation: ${t}.`,
    '',
    'STYLE\n::cue(.yellow) { color: yellow; }',
    '',
    'REGION\nid:bottom\nwidth:40%',
    '',
  ].join('\n');
  write('ep03-styled.vtt', `${header}\n${cues.join('\n\nNOTE a note between cues\n\n')}\n`);
  record('ep03-styled.vtt', 'spec-kit-ep03.srt', t, ep03);
}

// 3. ep03-bom-crlf.srt
{
  const t = 'UTF-8 byte-order mark and CRLF line endings';
  write('ep03-bom-crlf.srt', '﻿' + srt(ep03).replace(/\n/g, '\r\n'));
  record('ep03-bom-crlf.srt', 'spec-kit-ep03.srt', t, ep03);
}

// 4. ep01-no-numbers.srt
{
  const t = 'cue number lines removed';
  write('ep01-no-numbers.srt', srt(ep01, false));
  record('ep01-no-numbers.srt', 'spec-kit-ep01.srt', t, ep01);
}

// 5. ep03-overlap.srt
{
  const t = 'every 5th cue end extended by 1,500 ms so it overlaps the next cue; cues 11 and 12 written in swapped order';
  const cues = ep03.map((c, i) => (i % 5 === 4 ? { ...c, endMs: c.endMs + 1500 } : c));
  const written = cues.slice();
  [written[10], written[11]] = [written[11]!, written[10]!];
  write('ep03-overlap.srt', srt(written));
  record('ep03-overlap.srt', 'spec-kit-ep03.srt', t, cues);
}

function plainSegments(cues: Cue[]): Cue[] {
  // Plain text: start floored to whole seconds; end = next segment's start, null for the last.
  return cues.map((c, i) => ({
    startMs: Math.floor(c.startMs / 1000) * 1000,
    endMs: i + 1 < cues.length ? Math.floor(cues[i + 1]!.startMs / 1000) * 1000 : (null as unknown as number),
    lines: c.lines,
  }));
}

// 6. ep01-youtube-copy.txt
{
  const t = 'plain text in the YouTube "Show transcript" copy form: M:SS on its own line, cue text on the next line';
  write('ep01-youtube-copy.txt', ep01.map((c) => `${plainTs(c.startMs, false)}\n${c.lines.join(' ')}`).join('\n') + '\n');
  record('ep01-youtube-copy.txt', 'spec-kit-ep01.srt', t, plainSegments(ep01));
}

// 7. ep03-inline.txt
{
  const t = 'plain text, one "MM:SS text" line per cue';
  write('ep03-inline.txt', ep03.map((c) => `${plainTs(c.startMs, true)} ${c.lines.join(' ')}`).join('\n') + '\n');
  record('ep03-inline.txt', 'spec-kit-ep03.srt', t, plainSegments(ep03));
}

// 8. ep03-untimed.txt
{
  const t = 'plain text without timestamps: cue texts joined into paragraphs of 12 cues, separated by blank lines';
  const paras: string[] = [];
  for (let i = 0; i < ep03.length; i += 12) paras.push(ep03.slice(i, i + 12).map((c) => c.lines.join(' ')).join(' '));
  write('ep03-untimed.txt', paras.join('\n\n') + '\n');
  manifest['ep03-untimed.txt'] = {
    source: 'spec-kit-ep03.srt', transformation: t, cues: paras.length,
    first: { startMs: null, endMs: null }, last: { startMs: null, endMs: null },
  };
}

// 9. long-64min.srt
{
  const t = 'ep01 + ep03 + ep01 concatenated; each part shifted to start at the previous part\'s last cue end; renumbered';
  const shift = (cues: Cue[], by: number) => cues.map((c) => ({ ...c, startMs: c.startMs + by, endMs: c.endMs + by }));
  const o2 = ep01[ep01.length - 1]!.endMs;
  const o3 = o2 + ep03[ep03.length - 1]!.endMs;
  const all = [...ep01, ...shift(ep03, o2), ...shift(ep01, o3)];
  write('long-64min.srt', srt(all));
  record('long-64min.srt', 'spec-kit-ep01.srt + spec-kit-ep03.srt', t, all);
}

// 10. rolling-ep01.vtt
{
  const t = 'rolling auto-captions: each cue repeats the previous cue\'s last text line as its first line';
  const body = ep01.map((c, i) => {
    const prev = i > 0 ? [ep01[i - 1]!.lines[ep01[i - 1]!.lines.length - 1]!] : [];
    return `${hms(c.startMs, '.')} --> ${hms(c.endMs, '.')}\n${[...prev, ...c.lines].join('\n')}`;
  }).join('\n\n');
  write('rolling-ep01.vtt', `WEBVTT\n\nNOTE derived fixture. Source: spec-kit-ep01.srt. Transformation: ${t}.\n\n${body}\n`);
  record('rolling-ep01.vtt', 'spec-kit-ep01.srt', t, ep01);
}

const ordered = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(ordered, null, 2) + '\n');
console.log(`Wrote ${Object.keys(manifest).length} derived fixtures to ${OUT}`);
