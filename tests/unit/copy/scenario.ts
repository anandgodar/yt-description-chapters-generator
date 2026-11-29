// Shared base draft for copy tests: spec-kit-ep03.srt generated with a valid title (all targets ready).
import { generateDraft } from '../../../src/lib/generate/index';
import { parseTranscript } from '../../../src/lib/parse/index';
import type { CheckContext, Draft, HashtagItem, LineItem, VideoDetails } from '../../../src/lib/types';
import { real } from '../../helpers';

export function base(over: Partial<VideoDetails> = {}, file = real('spec-kit-ep03.srt')): { ctx: CheckContext; draft: Draft } {
  const details: VideoDetails = { title: 'Same feature request, two specs', durationText: '', durationMs: null, language: 'en', ...over };
  const r = parseTranscript(file, details.language);
  if (!r.ok) throw new Error(r.error.message);
  const ctx = { transcript: r.transcript, index: r.index, details };
  return { ctx, draft: generateDraft(ctx) };
}
export const userLine = (id: string, text: string, status: LineItem['status'] = 'user'): LineItem =>
  ({ id, text, citations: [], sourceText: null, status, grounding: null });
export const userTag = (id: string, text: string): HashtagItem => ({ id, text, citations: [], status: 'user', grounding: null });
