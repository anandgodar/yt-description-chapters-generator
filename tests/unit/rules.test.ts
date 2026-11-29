import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RULES } from '../../src/lib/rules';

function walk(dir: string): string[] {
  return readdirSync(dir).filter((n) => !n.startsWith('._') && n !== '.DS_Store').flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('rules module (R-16)', () => {
  const rules = Object.values(RULES);

  it('has rules', () => {
    expect(rules.length).toBeGreaterThan(10);
  });

  it('every youtube-rule has a source URL', () => {
    for (const r of rules.filter((x) => x.kind === 'youtube-rule')) {
      expect(r.source, r.id).toMatch(/^https:\/\//);
    }
  });

  it('every lastChecked is an ISO date or TODO(YOUTUBE_HELP_CHECK)', () => {
    for (const r of rules) {
      expect(r.lastChecked, r.id).toMatch(/^(\d{4}-\d{2}-\d{2}|TODO\(YOUTUBE_HELP_CHECK\))$/);
    }
  });

  it('is frozen', () => {
    expect(Object.isFrozen(RULES)).toBe(true);
    for (const r of rules) expect(Object.isFrozen(r)).toBe(true);
  });

  it('values match the constitution table and app policies', () => {
    expect(RULES.minChapters.value).toBe(3);
    expect(RULES.minChapterMs.value).toBe(10_000);
    expect(RULES.descriptionMaxBytes.value).toBe(5000);
    expect(RULES.maxHashtags.value).toBe(60);
    expect(RULES.defaultHashtagCap.value).toBe(15);
    expect(RULES.titleMaxChars.value).toBe(100);
    expect(RULES.maxInputBytes.value).toBe(5 * 1024 * 1024);
    expect(RULES.maxLineChars.value).toBe(200);
    expect(RULES.defaultHashtagCount.value).toBe(3);
    expect(RULES.minVideoMs.value).toBe(30_000);
  });

  it('no file in src/lib outside rules.ts repeats the distinctive rule literals', () => {
    const files = walk('src/lib').filter((f) => !f.endsWith(join('lib', 'rules.ts')));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/(?<![\d,.])5000(?!\d)/);
      expect(src, f).not.toContain('5_000');
      expect(src, f).not.toContain('1024 * 1024');
    }
  });
});
