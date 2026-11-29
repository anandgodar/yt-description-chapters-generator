// The single end-to-end test (quickstart.md steps 1–7), against the production build, keyboard only.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';

const EP03 = 'tests/fixtures/transcripts/spec-kit-ep03.srt';
const AR = 'tests/fixtures/transcripts/synthetic-ar-01.srt';
const LONG = 'tests/fixtures/transcripts/derived/long-64min.srt';
const TARGETS = ['hook', 'summary', 'chapters', 'hashtags', 'description'] as const;

/** Keyboard-only text entry: focus, select all, type. */
async function typeInto(page: Page, testid: string, text: string) {
  const el = page.getByTestId(testid);
  await el.focus();
  await page.keyboard.press('ControlOrMeta+a');
  if (text === '') await page.keyboard.press('Backspace');
  else await page.keyboard.type(text);
}
/** File input, then wait until the async read has put the file's text in the transcript field. */
async function loadFile(page: Page, path: string) {
  const first = readFileSync(path, 'utf8').split('\n').find((l) => /[^\d\s:,.>-]/.test(l))!.trim();
  await page.getByTestId('file-input').setInputFiles(path);
  await expect(page.getByTestId('transcript')).toHaveValue(new RegExp(first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
}
async function press(page: Page, testid: string) {
  await page.getByTestId(testid).focus();
  await page.keyboard.press('Enter');
}
async function axeScan(page: Page, scheme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme: scheme });
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => `${scheme}: ${v.id} — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test('load, generate, edit, fix, copy, accessibility, RTL and timing', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.protocol !== 'data:' && u.protocol !== 'blob:' && u.origin !== origin) foreign.push(req.url());
  });

  await page.goto('/');

  // 1–2. Load ep03 with the file input, type a title, Generate.
  await loadFile(page, EP03);
  await typeInto(page, 'title', 'Same request, two specs: what the constitution changed');
  await press(page, 'generate');
  await expect(page.getByTestId('parse-summary')).toContainText('Read as SRT: 388 cues');
  await expect(page.getByTestId('hook-1')).toBeVisible();
  await expect(page.getByTestId('summary-2')).toBeVisible();
  await expect(page.getByTestId('chapter-3-time')).toBeVisible();
  await expect(page.getByTestId('chapter-1-time')).toHaveValue('0:00');
  await expect(page.getByTestId('hashtag-3')).toBeVisible();
  for (const t of TARGETS) await expect(page.getByTestId(`copy-${t}-state`)).toContainText('Ready');

  // 3. Chapter 2 to 5 s after chapter 1 → blocked with chapters.min-length; fix it → ready.
  const ch2 = await page.getByTestId('chapter-2-time').inputValue();
  await typeInto(page, 'chapter-2-time', '0:05');
  await expect(page.getByTestId('copy-chapters-state')).toContainText('Blocked');
  await expect(page.getByTestId('copy-description-state')).toContainText('Blocked');
  const minLength = 'Chapter 1 is 5 seconds long. Each chapter must be at least 10 seconds. Move chapter 2 to 0:10 or later, or remove one of them.';
  await expect(page.getByText(minLength).first()).toBeVisible();
  const t2 = page.getByTestId('chapter-2-time');
  await expect(t2).toHaveAttribute('aria-invalid', 'true');
  const described = await t2.evaluate((el) => (el.getAttribute('aria-describedby') ?? '').split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '').join(' '));
  expect(described).toContain(minLength);
  await typeInto(page, 'chapter-2-time', ch2);
  await expect(page.getByTestId('copy-chapters-state')).toContainText('Ready');
  await expect(t2).not.toHaveAttribute('aria-invalid', 'true');

  // 4. "<" in the hook → message with position; text unchanged until Fix, which writes "‹".
  const hook = await page.getByTestId('hook-1').inputValue();
  await page.getByTestId('hook-1').focus();
  await page.keyboard.press('End');
  await page.keyboard.type(' <');
  await expect(page.getByTestId('copy-hook-state')).toContainText('Blocked');
  await expect(page.getByText(`The hook has "<" at line 1, character ${hook.length + 2}.`).first()).toBeVisible();
  await expect(page.getByTestId('hook-1')).toHaveValue(`${hook} <`);
  await press(page, 'fix-hook-1');
  await expect(page.getByTestId('hook-1')).toHaveValue(`${hook} ‹`);
  await expect(page.getByTestId('copy-hook-state')).toContainText('Ready');

  // Source link focuses its cited segment.
  await press(page, 'source-ch-1');
  await expect(page.getByTestId('segment-0')).toBeFocused();
  await expect(page.getByTestId('segment-0')).toContainText('Cited');

  // 5. Alt+Shift+D → clipboard equals the description preview; status ends with the flagged clause.
  await page.keyboard.press('Alt+Shift+KeyD');
  await expect(page.getByTestId('status-region')).toHaveText(/^Copied the full description \([\d,]+ bytes\)\. (No flagged lines were left out|\d+ flagged lines? (was|were) left out)\.$/);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toBe(await page.getByTestId('description-preview').inputValue());

  // 6. Accessibility in light and dark schemes; no horizontal scroll at 320 px.
  await axeScan(page, 'light');
  await axeScan(page, 'dark');
  for (const width of [320, 640]) { // 640 px = a 1280 px window at 200% zoom
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width} px`).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  // RTL (FX-1 item 3): language Other, Arabic fixture; fields keep dir="auto" and render right-to-left.
  await page.getByTestId('language').focus();
  await page.getByTestId('language').selectOption('other');
  await loadFile(page, AR);
  await press(page, 'generate');
  await expect(page.getByTestId('confirm-dialog')).toBeVisible();
  await expect(page.getByTestId('confirm-cancel')).toBeFocused();
  await press(page, 'confirm-ok');
  await expect(page.getByTestId('parse-summary')).toContainText('Transcript language: Other (no word lists).');
  for (const id of ['transcript', 'segment-1', 'hook-1']) {
    const el = page.getByTestId(id);
    await expect(el).toHaveAttribute('dir', 'auto');
    expect(await el.evaluate((e) => getComputedStyle(e).direction), id).toBe('rtl');
  }

  // 7. Chromium timing assertion on long-64min.srt (R-14).
  await page.getByTestId('language').selectOption('en');
  await loadFile(page, LONG);
  await page.evaluate(() => performance.clearMeasures());
  await press(page, 'generate');
  await expect(page.getByTestId('parse-summary')).toContainText('Read as SRT');
  await expect(page.getByTestId('hook-1')).toBeVisible();
  await page.getByTestId('summary-1').focus();
  await page.keyboard.press('End');
  for (let i = 0; i < 10; i++) {
    await page.keyboard.type('x');
    await page.waitForTimeout(30);
  }
  const timing = await page.evaluate(() => ({
    generate: performance.getEntriesByName('generate', 'measure').map((e) => e.duration),
    edit: performance.getEntriesByName('edit', 'measure').map((e) => e.duration),
  }));
  console.log(`[e2e timing] generate ${timing.generate.map((x) => x.toFixed(1)).join(', ')} ms; edits ${timing.edit.map((x) => x.toFixed(1)).join(', ')} ms`);
  expect(timing.generate.length).toBeGreaterThan(0);
  expect(timing.generate[timing.generate.length - 1]!).toBeLessThan(1000);
  expect(timing.edit.length).toBeGreaterThanOrEqual(10);
  const edits = timing.edit.slice(-10).sort((a, b) => a - b);
  expect(edits[5]!).toBeLessThan(100);

  // Throughout: no request to any other origin.
  expect(foreign).toEqual([]);
});
