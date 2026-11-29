// generateDraft: deterministic draft from a parsed transcript and the typed details.
import type { Draft, Transcript, TranscriptIndex, VideoDetails } from '../types';
import { RULES } from '../rules';
import { buildUnits } from './units';
import { buildChapters } from './chapters';
import { selectHook } from './hook';
import { selectSummary } from './summary';
import { selectHashtags } from './hashtags';
import * as M from '../validate/messages';

export function generateDraft(input: { transcript: Transcript; index: TranscriptIndex; details: VideoDetails }): Draft {
  const { transcript, index, details } = input;
  const units = buildUnits(transcript, index);
  const ch = buildChapters(transcript, index, details, units);
  const chaptersNote = ch.origin === 'existing-list'
    ? M.noteChaptersExisting()
    : ch.chaptersState.kind === 'ok' ? null : ch.chaptersState.message;
  const cap = RULES.defaultHashtagCap.value;
  const hook = selectHook(transcript, index, units);
  const summary = selectSummary(transcript, index, units, ch.sections, new Set(hook.units));
  const hashtags = selectHashtags(transcript, index, units, ch.sections, details.title, cap);
  return {
    origin: ch.origin,
    chapters: ch.chapters,
    chaptersState: ch.chaptersState,
    hook: hook.lines,
    summary: summary.lines,
    hashtags: hashtags.items,
    hashtagCap: cap,
    sectionNotes: { hook: hook.note, summary: summary.note, chapters: chaptersNote, hashtags: hashtags.note },
    dirty: false,
    userAdds: 0,
  };
}
