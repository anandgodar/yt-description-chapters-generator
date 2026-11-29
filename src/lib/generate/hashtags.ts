// R-3d hashtags: integer salience n² / s, compound bigrams, exact cross-multiplied comparisons.
import type { HashtagItem, Language, Transcript, TranscriptIndex, Unit } from '../types';
import { RULES } from '../rules';
import { PARAMS } from './params';
import { buildTitleContext } from './titles';
import { unitSections } from './summary';
import { graphemeCount } from '../text/count';
import { comparisonKey } from '../text/normalize';
import { isDigitNumber, isStopword } from '../text/tokenize';
import { NUMBER_WORD_SET } from '../text/lang/en';
import { checkHashtagGrounding } from '../ground/grounding';
import { countHashtags, hashtagsIn } from '../validate/hashtags';
import { noteHashtagsEmpty } from '../validate/messages';

const ALLOWED = /^[\p{L}\p{M}\p{N}_]+$/u;
const SHORT_SCRIPTS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;

export function isHashtagToken(text: string, language: Language): boolean {
  const key = comparisonKey(text);
  if (!ALLOWED.test(text) || isDigitNumber(key) || /^\p{Nd}+$/u.test(key)) return false;
  if (language === 'en' && NUMBER_WORD_SET.has(key)) return false;
  if (isStopword(key, language)) return false;
  return graphemeCount(text) >= (SHORT_SCRIPTS.test(text) ? 2 : 3);
}

interface Cand {
  keys: string[];
  n: number;
  sections: Set<number>;
  first: number; // global token position of the first occurrence
  firstSegs: number[];
}

/** a/b ≥ c/d with integers: a·d vs c·b. */
const cmp = (an: number, as: number, bn: number, bs: number) => an * an * bs - bn * bn * as;

export function selectHashtags(
  transcript: Transcript, index: TranscriptIndex, units: readonly Unit[], sections: readonly [number, number][] | null,
  title: string, cap: number,
): { items: HashtagItem[]; note: string | null } {
  const lang = transcript.language;
  const ctx = buildTitleContext(transcript, index, units);
  const sec = unitSections(transcript, units, sections);
  const flat = ctx.toks.flat();
  const surface = new Map<string, Map<string, number>>();
  const cands = new Map<string, Cand>();
  const add = (keys: string[], pos: number, segs: number[], section: number) => {
    const id = keys.join(' ');
    let c = cands.get(id);
    if (!c) { c = { keys, n: 0, sections: new Set(), first: pos, firstSegs: segs }; cands.set(id, c); }
    c.n++;
    c.sections.add(section);
  };
  const textOf = (t: { s: number; e: number }) => ctx.stream.slice(t.s, t.e);
  flat.forEach((t, i) => {
    if (t.unit < 0) return;
    const txt = textOf(t);
    if (!isHashtagToken(txt, lang)) return;
    const forms = surface.get(t.key) ?? new Map<string, number>();
    forms.set(txt, (forms.get(txt) ?? 0) + 1);
    surface.set(t.key, forms);
    const s = sec[t.unit]!;
    add([t.key], i, [t.seg], s);
    const nx = flat[i + 1];
    if (nx && nx.unit === t.unit && nx.key !== t.key && ctx.stream.slice(t.e, nx.s).trim() === '' && ctx.stream.slice(t.e, nx.s) !== ''
      && isHashtagToken(textOf(nx), lang)) {
      add([t.key, nx.key], i, t.seg === nx.seg ? [t.seg] : [t.seg, nx.seg], s);
    }
  });
  const list = [...cands.values()].filter((c) => c.n >= 2);
  const uni = (k: string) => cands.get(k);
  // Rank key as (n, s) of the best salience among itself and, for compounds, its components.
  const rank = list.map((c) => {
    let best = { n: c.n, s: c.sections.size };
    if (c.keys.length === 2) {
      const [x, y] = [uni(c.keys[0]!)!, uni(c.keys[1]!)!];
      const a = Math.max(x.n, y.n), b = Math.min(x.n, y.n);
      const compound = c.n >= PARAMS.compoundMinCount && PARAMS.compoundRareRatio * c.n >= b && PARAMS.compoundCommonRatio * c.n >= a;
      if (compound) for (const u of [x, y]) if (cmp(u.n, u.sections.size, best.n, best.s) > 0) best = { n: u.n, s: u.sections.size };
    }
    return { c, best };
  });
  rank.sort((p, q) => -cmp(p.best.n, p.best.s, q.best.n, q.best.s)
    || q.c.keys.length - p.c.keys.length
    || -cmp(p.c.n, p.c.sections.size, q.c.n, q.c.sections.size)
    || p.c.first - q.c.first);
  const titleKeys = new Set(hashtagsIn(title).map((h) => comparisonKey(h.slice(1))));
  const count = Math.min(RULES.defaultHashtagCount.value, cap, RULES.maxHashtags.value - countHashtags(title));
  const used = new Set<string>();
  const accepted: Cand[] = [];
  for (const { c } of rank) {
    if (accepted.length >= count) break;
    if (c.keys.some((k) => used.has(k)) || titleKeys.has(c.keys.join(''))) continue;
    accepted.push(c);
    c.keys.forEach((k) => used.add(k));
  }
  const form = (k: string) => {
    const forms = [...surface.get(k)!.entries()];
    let best = forms[0]!;
    for (const f of forms) if (f[1] > best[1]) best = f;
    return best[0].charAt(0).toUpperCase() + best[0].slice(1);
  };
  const items = accepted.map((c, i): HashtagItem => {
    const text = `#${c.keys.map(form).join('')}`;
    const grounding = checkHashtagGrounding(text, c.firstSegs.map((s) => index.tokens[s]!));
    return { id: `tag-${i + 1}`, text, citations: c.firstSegs, status: grounding.ok ? 'generated' : 'flagged', grounding };
  });
  return { items, note: items.length ? null : noteHashtagsEmpty() };
}
