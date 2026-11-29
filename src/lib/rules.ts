// Every YouTube rule and app policy, in one module (constitution I, R-16).
// Values, sources and last-checked dates are copied from the constitution's constants table.
// App policies have no external source; their `lastChecked` is the date the policy was set.

export type RuleKind = 'youtube-rule' | 'app-policy';

export interface Rule<V> {
  readonly id: string;
  readonly value: V;
  readonly kind: RuleKind;
  readonly source: string | null;
  readonly lastChecked: string;
  readonly note?: string;
}

const TODO = 'TODO(YOUTUBE_HELP_CHECK)';
const CHAPTERS_HELP = 'https://support.google.com/youtube/answer/9884579';
const VIDEOS_API = 'https://developers.google.com/youtube/v3/docs/videos';
const DETAILS_HELP = 'https://support.google.com/youtube/answer/57404';
const HASHTAGS_HELP = 'https://support.google.com/youtube/answer/6390658';
const POLICY_DATE = '2026-11-29';

const MIN_CHAPTER_MS = 10_000;
const MIN_CHAPTERS = 3;

function rule<V>(r: Rule<V>): Rule<V> {
  return Object.freeze(r);
}

export const RULES = Object.freeze({
  firstChapterStartMs: rule({
    id: 'first-chapter-start', value: 0, kind: 'youtube-rule', source: CHAPTERS_HELP, lastChecked: TODO,
  }),
  minChapters: rule({
    id: 'min-chapters', value: MIN_CHAPTERS, kind: 'youtube-rule', source: CHAPTERS_HELP, lastChecked: TODO,
  }),
  minChapterMs: rule({
    id: 'min-chapter-length', value: MIN_CHAPTER_MS, kind: 'youtube-rule', source: CHAPTERS_HELP, lastChecked: TODO,
  }),
  lastChapterBeforeEndMs: rule({
    id: 'last-chapter-before-end', value: 10_000, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
  }),
  descriptionMaxBytes: rule({
    id: 'description-max-bytes', value: 5000, kind: 'youtube-rule', source: `${VIDEOS_API} ; ${DETAILS_HELP}`,
    lastChecked: TODO, note: 'API reference checked 2026-11-29; Help page: TODO(YOUTUBE_HELP_CHECK). Unit: UTF-8 bytes.',
  }),
  bannedDescriptionChars: rule({
    id: 'banned-description-chars', value: Object.freeze(['<', '>']) as readonly string[], kind: 'youtube-rule',
    source: VIDEOS_API, lastChecked: '2026-11-29',
  }),
  maxHashtags: rule({
    id: 'max-hashtags', value: 60, kind: 'youtube-rule', source: HASHTAGS_HELP, lastChecked: TODO,
    note: 'More than 60 hashtags (title included) and YouTube ignores all of them.',
  }),
  hashtagNoSpaces: rule({
    id: 'hashtag-no-spaces', value: true, kind: 'youtube-rule', source: HASHTAGS_HELP, lastChecked: TODO,
  }),
  defaultHashtagCap: rule({
    id: 'default-hashtag-cap', value: 15, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
  }),
  titleMaxChars: rule({
    id: 'title-max-length', value: 100, kind: 'youtube-rule', source: VIDEOS_API, lastChecked: TODO,
    note: 'Character unit not documented by YouTube; counted as UTF-16 code units (R-4), the most conservative choice. TODO(YOUTUBE_HELP_CHECK).',
  }),
  titleBannedChars: rule({
    id: 'title-banned-chars', value: Object.freeze(['<', '>']) as readonly string[], kind: 'youtube-rule',
    source: VIDEOS_API, lastChecked: TODO,
  }),
  maxInputBytes: rule({
    id: 'max-input-bytes', value: 5 * 1024 * 1024, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
  }),
  maxLineChars: rule({
    id: 'max-line-chars', value: 200, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
  }),
  defaultHashtagCount: rule({
    id: 'default-hashtag-count', value: 3, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
  }),
  chapterCapSecondsPerChapter: rule({
    id: 'chapter-cap', value: 120, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
    note: 'cap = max(3, floor(lengthS / 120))',
  }),
  minVideoMs: rule({
    id: 'min-video-length', value: MIN_CHAPTERS * MIN_CHAPTER_MS, kind: 'app-policy', source: null, lastChecked: POLICY_DATE,
    note: '30 s = 3 chapters × 10 s',
  }),
});

export type RuleKey = keyof typeof RULES;

/** Chapter cap: max(3, floor(lengthS / 120)). */
export function chapterCap(lengthMs: number): number {
  const lengthS = Math.floor(lengthMs / 1000);
  return Math.max(RULES.minChapters.value, Math.floor(lengthS / RULES.chapterCapSecondsPerChapter.value));
}
