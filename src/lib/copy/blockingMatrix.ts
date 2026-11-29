// FR-019a blocking matrix as data (contracts/check-catalogue.md). Tested row by row.
import type { BlockName, CheckResult, CopyTarget, RuleId } from '../types';

export interface MatrixRow {
  readonly key: string;
  readonly ruleIds: readonly RuleId[];
  readonly block?: BlockName;
  readonly status?: CheckResult['status'];
  readonly blocks: readonly CopyTarget[];
  readonly notes: readonly CopyTarget[];
}

const ALL: readonly CopyTarget[] = ['hook', 'summary', 'chapters', 'hashtags', 'description'];
const CHAPTER_RULES: readonly RuleId[] = ['chapters.first-at-zero', 'chapters.min-count', 'chapters.min-length', 'chapters.ascending',
  'chapters.bad-time', 'chapters.empty-title', 'chapters.last-before-end'];

export const BLOCKING_MATRIX: readonly MatrixRow[] = Object.freeze([
  { key: 'title.*', ruleIds: ['title.required', 'title.max-length', 'title.banned-chars'], blocks: ALL, notes: [] },
  { key: 'chapters.*', ruleIds: CHAPTER_RULES, status: 'fail', blocks: ['chapters', 'description'], notes: [] },
  { key: 'chapters.last-before-end (skipped)', ruleIds: ['chapters.last-before-end'], status: 'skipped', blocks: [], notes: ['chapters', 'description'] },
  { key: 'description.max-bytes', ruleIds: ['description.max-bytes'], blocks: ['description'], notes: [] },
  { key: 'text.banned-chars:hook', ruleIds: ['text.banned-chars'], block: 'hook', blocks: ['hook', 'description'], notes: [] },
  { key: 'text.banned-chars:summary', ruleIds: ['text.banned-chars'], block: 'summary', blocks: ['summary', 'description'], notes: [] },
  { key: 'text.banned-chars:chapter title', ruleIds: ['text.banned-chars'], block: 'chapter title', blocks: ['chapters', 'description'], notes: [] },
  { key: 'text.banned-chars:hashtag', ruleIds: ['text.banned-chars'], block: 'hashtag', blocks: ['hashtags', 'description'], notes: [] },
  { key: 'hashtags.max-total', ruleIds: ['hashtags.max-total'], blocks: ['hashtags', 'description'], notes: [] },
  { key: 'hashtags.no-spaces', ruleIds: ['hashtags.no-spaces'], blocks: ['hashtags', 'description'], notes: [] },
  { key: 'grounding.flagged', ruleIds: ['grounding.flagged'], blocks: [], notes: [] },
  { key: 'notes', ruleIds: ['grounding.edited-note', 'hashtags.shape', 'duration.short'], blocks: [], notes: ['description'] },
]);

export function matrixRow(r: CheckResult): MatrixRow | undefined {
  return BLOCKING_MATRIX.find((row) => row.ruleIds.includes(r.ruleId)
    && (row.block === undefined || row.block === r.location.block)
    && (row.status === undefined || row.status === r.status));
}

/** Targets this result blocks (blocking failures) or annotates (notes). */
export function targetsFor(r: CheckResult): { blocks: readonly CopyTarget[]; notes: readonly CopyTarget[] } {
  const row = matrixRow(r);
  return row ? { blocks: r.severity === 'blocking' && r.status === 'fail' ? row.blocks : [], notes: row.notes } : { blocks: [], notes: [] };
}
