import { describe, expect, it } from 'vitest';
import { removeFillers } from '../../../src/lib/generate/fillers';

describe('removeFillers (FR-007a/b)', () => {
  it('removes um uh uhm erm ah hmm mm mhm as whole words, by comparison key', () => {
    expect(removeFillers('um so uh we UM built hmm it mm mhm ah erm uhm ok', 'en')).toBe('so we built it ok');
    expect(removeFillers('umbrella and uhh stay', 'en')).toBe('umbrella and uhh stay');
  });
  it('removes one comma directly after a filler', () => {
    expect(removeFillers('So, um, we start, uh, now', 'en')).toBe('So, we start, now');
    expect(removeFillers('um,, twice', 'en')).toBe(', twice');
  });
  it('removes "you know" only before a comma or at the end of the unit', () => {
    expect(removeFillers('it was, you know, hard', 'en')).toBe('it was, hard');
    expect(removeFillers('it was hard you know', 'en')).toBe('it was hard');
    expect(removeFillers('do you know the answer', 'en')).toBe('do you know the answer');
    expect(removeFillers('you know.', 'en')).toBe('you know.');
  });
  it('never removes er or like', () => {
    expect(removeFillers('er I like it', 'en')).toBe('er I like it');
  });
  it('collapses spaces and never re-capitalises', () => {
    expect(removeFillers('  um   the   start  ', 'en')).toBe('the start');
  });
  it("'other' removes nothing (FR-007b)", () => {
    expect(removeFillers('Ich komme um 8 Uhr, you know', 'other')).toBe('Ich komme um 8 Uhr, you know');
    expect(removeFillers('Ich komme um 8 Uhr', 'en')).toBe('Ich komme 8 Uhr');
    expect(removeFillers('a   b', 'other')).toBe('a b');
  });
});
