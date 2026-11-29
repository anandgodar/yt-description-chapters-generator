import { describe, expect, it } from 'vitest';
import { checkFileEncoding, checkInputSize } from '../../../src/lib/parse/detect';
import { parseTranscript } from '../../../src/lib/parse/index';
import { utf8ByteLength } from '../../../src/lib/text/count';
import { edge, edgeBytes } from '../../helpers';

const LIMIT = 5 * 1024 * 1024;

describe('checkInputSize (FR-003)', () => {
  it('passes at exactly 5 MB', () => expect(checkInputSize(LIMIT)).toBeNull());
  it('fails at 5 MB + 1 byte with limit and actual size', () => {
    const text = 'a'.repeat(LIMIT + 1); // generated at run time, never committed
    const err = checkInputSize(utf8ByteLength(text));
    expect(err?.code).toBe('too-large');
    expect(err?.message).toBe('This transcript is 5,242,881 bytes; the limit is 5 MB. Nothing was read.');
  });
  it('gives MB with one decimal for clearly larger input', () => {
    expect(checkInputSize(Math.round(6.2 * LIMIT / 5))?.message).toBe('This transcript is 6.2 MB; the limit is 5 MB. Nothing was read.');
  });
});

describe('checkFileEncoding (R-7)', () => {
  const msg = 'This file is saved as UTF-16 text. Save it as UTF-8 and load it again. Nothing was read.';
  it('flags FF FE (UTF-16 LE BOM)', () => {
    expect(checkFileEncoding(edgeBytes('utf16le-bom.srt'))).toEqual({ code: 'utf16', line: null, message: msg });
  });
  it('flags FE FF (UTF-16 BE BOM)', () => {
    expect(checkFileEncoding(new Uint8Array([0xfe, 0xff, 0, 0x41]))?.code).toBe('utf16');
  });
  it('flags >= 40% 00 bytes in the first 512 bytes (no BOM)', () => {
    expect(checkFileEncoding(edgeBytes('utf16-nobom.srt'))?.code).toBe('utf16');
  });
  it('passes UTF-8 text and a UTF-8 BOM', () => {
    expect(checkFileEncoding(new TextEncoder().encode('1\n00:00:00,000 --> 00:00:01,000\nhi'))).toBeNull();
    expect(checkFileEncoding(new Uint8Array([0xef, 0xbb, 0xbf, 0x41]))).toBeNull();
  });
});

describe('parseTranscript input errors (lib-api guarantee 4)', () => {
  it('empty for edge/empty.txt and whitespace', () => {
    for (const t of [edge('empty.txt'), '   \n\t\n']) {
      const r = parseTranscript(t, 'en');
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('empty');
      expect('transcript' in r).toBe(false);
    }
  });
  it('not-text for U+0000', () => {
    const r = parseTranscript('hello\u0000world', 'en');
    expect(r.ok ? null : r.error.code).toBe('not-text');
  });
  it('not-text for > 1% U+FFFD (binary decoded leniently)', () => {
    const decoded = new TextDecoder('utf-8').decode(edgeBytes('binary.bin'));
    const r = parseTranscript(decoded, 'en');
    expect(r.ok ? null : r.error.code).toBe('not-text');
    expect('transcript' in r).toBe(false);
  });
  it('1% or fewer U+FFFD is still text', () => {
    const t = '0:00 ' + 'word '.repeat(100) + '�';
    expect(parseTranscript(t, 'en').ok).toBe(true);
  });
});
