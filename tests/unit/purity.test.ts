import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir: string): string[] {
  return readdirSync(dir).filter((n) => !n.startsWith('._') && n !== '.DS_Store').flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Strip comments so documentation can mention the forbidden names. */
function code(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

const LIB_FORBIDDEN: [string, RegExp][] = [
  ['document', /\bdocument\b/],
  ['window', /\bwindow\b/],
  ['navigator', /\bnavigator\b/],
  ['fetch', /\bfetch\b/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['EventSource', /\bEventSource\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['URL import(', /\bimport\(\s*['"`](?:https?:)?\/\//],
  ['localStorage', /\blocalStorage\b/],
  ['sessionStorage', /\bsessionStorage\b/],
  ['indexedDB', /\bindexedDB\b/],
  ['Date', /\bDate\b/],
  ['Math.random', /\bMath\.random\b/],
];

describe('purity (lib-api guarantee 5, R-10)', () => {
  const libFiles = walk('src/lib');
  it('src/lib has files', () => expect(libFiles.length).toBeGreaterThan(0));
  for (const f of libFiles) {
    it(`${f} uses no DOM, network, storage, Date or randomness`, () => {
      const src = code(readFileSync(f, 'utf8'));
      for (const [name, re] of LIB_FORBIDDEN) expect(re.test(src), `${f} references ${name}`).toBe(false);
    });
  }
});

describe('no persistence anywhere in src (FR-028)', () => {
  for (const f of walk('src')) {
    it(`${f} uses no storage`, () => {
      const src = code(readFileSync(f, 'utf8'));
      for (const re of [/\blocalStorage\b/, /\bsessionStorage\b/, /\bindexedDB\b/, /document\.cookie/]) {
        expect(re.test(src), `${f} matches ${re}`).toBe(false);
      }
    });
  }
});
