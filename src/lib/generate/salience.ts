// R-3 shared salience: tf × idf over sections, with 9-decimal rounding for comparisons.
import { PARAMS } from './params';

const SCALE = 10 ** PARAMS.roundDecimals;
export function round9(x: number): number {
  return Math.round(x * SCALE) / SCALE;
}

/** sections: content keys per section. Returns salience(key, sectionIndex). */
export function buildSalience(sections: readonly (readonly string[])[]): (key: string, section: number) => number {
  const S = sections.length;
  const tf = sections.map((keys) => {
    const m = new Map<string, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return m;
  });
  const df = new Map<string, number>();
  for (const m of tf) for (const k of m.keys()) df.set(k, (df.get(k) ?? 0) + 1);
  return (key, section) => {
    const t = tf[section]?.get(key) ?? 0;
    const d = df.get(key) ?? 0;
    return t === 0 || d === 0 ? 0 : t * Math.log(1 + S / d);
  };
}
