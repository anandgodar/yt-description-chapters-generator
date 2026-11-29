// T114: WCAG 2.2 AA contrast of every colour-token pair used together, in both themes (styles.css).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/ui/styles.css', 'utf8');
function tokens(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1]!, m[2]!]));
}
const light = tokens(css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {'))));
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const dark = { ...light, ...tokens(css.slice(darkStart, css.indexOf('}', css.indexOf(':root {', darkStart)))) };

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

// [foreground, background, minimum]
const TEXT: [string, string][] = [
  ['text', 'bg'], ['text', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['bad', 'bg'], ['bad', 'surface'],
  ['ok', 'bg'], ['ok', 'surface'], ['note', 'bg'], ['note', 'surface'], ['accent', 'bg'], ['accent', 'surface'],
  ['accent-text', 'accent'], ['text', 'flag-bg'],
];
const UI: [string, string][] = [['border', 'bg'], ['border', 'surface'], ['focus', 'bg'], ['focus', 'surface']];

for (const [name, theme] of [['light', light], ['dark', dark]] as const) {
  describe(`${name} theme contrast`, () => {
    for (const [fg, bg] of TEXT) it(`${fg} on ${bg} ≥ 4.5:1`, () => expect(ratio(theme[fg]!, theme[bg]!)).toBeGreaterThanOrEqual(4.5));
    for (const [fg, bg] of UI) it(`${fg} on ${bg} ≥ 3:1`, () => expect(ratio(theme[fg]!, theme[bg]!)).toBeGreaterThanOrEqual(3));
  });
}
