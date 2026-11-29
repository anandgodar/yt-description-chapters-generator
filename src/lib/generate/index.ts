// generateDraft: deterministic draft from a parsed transcript and the typed details.
import type { Draft, Transcript, TranscriptIndex, VideoDetails } from '../types';
import { RULES } from '../rules';
import { buildUnits } from './units';
import { buildChapters } from './chapters';
import * as M from '../validate/messages';

export function generateDraft(input: { transcript: Transcript; index: TranscriptIndex; details: VideoDetails }): Draft {
  const { transcript, index, details } = input;
  const units = buildUnits(transcript, index);
  const ch = buildChapters(transcript, index, details, units);
  const chaptersNote = ch.origin === 'existing-list'
    ? M.noteChaptersExisting()
    : ch.chaptersState.kind === 'ok' ? null : ch.chaptersState.message;
  return {
    origin: ch.origin,
    chapters: ch.chapters,
    chaptersState: ch.chaptersState,
    hook: [],
    summary: [],
    hashtags: [],
    hashtagCap: RULES.defaultHashtagCap.value,
    sectionNotes: { hook: null, summary: null, chapters: chaptersNote, hashtags: null },
    dirty: false,
    userAdds: 0,
  };
}
