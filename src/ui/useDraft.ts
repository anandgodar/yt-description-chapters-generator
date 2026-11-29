// UI state: input, video details, parse result and draft. In memory only (FR-028).
import { useMemo, useReducer } from 'react';
import {
  addItem, applyFix, approveItem, detectFormat, editItem, evaluateCopyTargets, generateDraft, normalizeInput, parseDuration,
  parseTranscript, removeItem, setHashtagCap,
  type CheckContext, type CheckFix, type CopyEvaluation, type CopyTarget, type Draft, type Language, type ParseResult, type VideoDetails,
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
  | { type: 'setDraft'; draft: Draft }
  | { type: 'edit'; id: string; patch: { text?: string; timeText?: string; title?: string } }
  | { type: 'approve'; id: string }
  | { type: 'add'; kind: 'chapter' | 'summary' | 'hashtag'; afterId: string | null }
  | { type: 'remove'; id: string }
  | { type: 'fix'; fix: CheckFix }
  | { type: 'cap'; n: number };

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

export function checkContext(s: DraftState): CheckContext | null {
  return s.parse?.ok ? { transcript: s.parse.transcript, index: s.parse.index, details: details(s) } : null;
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
  const ctx = checkContext(s);
  if (!s.draft || !ctx) return s;
  switch (a.type) {
    case 'edit': return { ...s, draft: editItem(s.draft, a.id, a.patch, ctx) };
    case 'approve': return { ...s, draft: approveItem(s.draft, a.id) };
    case 'add': return { ...s, draft: addItem(s.draft, a.kind, a.afterId) };
    case 'remove': return { ...s, draft: removeItem(s.draft, a.id) };
    case 'fix': return { ...s, draft: applyFix(s.draft, a.fix) };
    case 'cap': return { ...s, draft: setHashtagCap(s.draft, a.n, ctx) };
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
    edit: (id: string, patch: { text?: string; timeText?: string; title?: string }) => { markStart('edit'); dispatch({ type: 'edit', id, patch }); },
    approve: (id: string) => dispatch({ type: 'approve', id }),
    add: (kind: 'chapter' | 'summary' | 'hashtag', afterId: string | null) => dispatch({ type: 'add', kind, afterId }),
    remove: (id: string) => dispatch({ type: 'remove', id }),
    fix: (fix: CheckFix) => dispatch({ type: 'fix', fix }),
    cap: (n: number) => dispatch({ type: 'cap', n }),
    dispatch,
  };
  return { state, ctx, evaluations, isChapterList, languageNote, actions };
}
