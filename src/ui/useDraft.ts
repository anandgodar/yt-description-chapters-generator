// UI state: input, video details, parse result and draft. In memory only (FR-028).
import { useMemo, useReducer } from 'react';
import {
  detectFormat, evaluateCopyTargets, generateDraft, normalizeInput, parseDuration, parseTranscript,
  type CheckContext, type CopyEvaluation, type CopyTarget, type Draft, type Language, type ParseResult, type VideoDetails,
} from '../lib/index';
import { markStart } from './platform/perf';

export interface DraftState {
  readonly input: string;
  readonly title: string;
  readonly durationText: string;
  readonly language: Language;
  readonly parse: ParseResult | null;
  readonly draft: Draft | null;
  /** Language the current draft was generated with. */
  readonly draftLanguage: Language | null;
  /** Bumped on each generate, so effects can react to it. */
  readonly generation: number;
}

export type Action =
  | { type: 'setInput'; text: string }
  | { type: 'setTitle'; title: string }
  | { type: 'setDuration'; text: string }
  | { type: 'setLanguage'; language: Language }
  | { type: 'generate' }
  | { type: 'setDraft'; draft: Draft };

export const initialState: DraftState = {
  input: '', title: '', durationText: '', language: 'en', parse: null, draft: null, draftLanguage: null, generation: 0,
};

export function durationMs(text: string): number | null {
  const d = parseDuration(text);
  return d && 'ms' in d ? d.ms : null;
}

export function details(s: DraftState): VideoDetails {
  return { title: s.title, durationText: s.durationText, durationMs: durationMs(s.durationText), language: s.language };
}

function generate(s: DraftState): DraftState {
  const parse = parseTranscript(s.input, s.language);
  const draft = parse.ok ? generateDraft({ transcript: parse.transcript, index: parse.index, details: details(s) }) : null;
  return { ...s, parse, draft, draftLanguage: parse.ok ? s.language : null, generation: s.generation + 1 };
}

export function reducer(s: DraftState, a: Action): DraftState {
  switch (a.type) {
    case 'setInput': {
      const next = { ...s, input: a.text };
      // An existing chapter list has nothing to generate: it is read and used as written (FR-006c).
      if (a.text.trim() !== '' && detectFormat(normalizeInput(a.text)) === 'chapter-list') return generate(next);
      return next;
    }
    case 'setTitle': return { ...s, title: a.title };
    case 'setDuration': return { ...s, durationText: a.text };
    case 'setLanguage': return { ...s, language: a.language };
    case 'generate': return generate(s);
    case 'setDraft': return { ...s, draft: a.draft };
  }
}

export function useDraft() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const ctx: CheckContext | null = useMemo(() => {
    if (!state.parse?.ok) return null;
    // Edits to the transcript after generating do not change the parsed source until regenerate.
    return { transcript: state.parse.transcript, index: state.parse.index, details: details(state) };
  }, [state.parse, state.title, state.durationText, state.language]);
  const evaluations: Record<CopyTarget, CopyEvaluation> | null = useMemo(
    () => (state.draft && ctx ? evaluateCopyTargets(state.draft, ctx) : null), [state.draft, ctx]);
  const isChapterList = useMemo(
    () => state.input.trim() !== '' && detectFormat(normalizeInput(state.input)) === 'chapter-list', [state.input]);
  const languageNote = state.draft !== null && state.draftLanguage !== null && state.draftLanguage !== state.language;
  const actions = {
    setInput: (text: string) => dispatch({ type: 'setInput', text }),
    setTitle: (title: string) => dispatch({ type: 'setTitle', title }),
    setDuration: (text: string) => dispatch({ type: 'setDuration', text }),
    setLanguage: (language: Language) => dispatch({ type: 'setLanguage', language }),
    generate: () => { markStart('generate'); dispatch({ type: 'generate' }); },
    dispatch,
  };
  return { state, ctx, evaluations, isChapterList, languageNote, actions };
}
