import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { copyConfirmation, countHashtags, type CopyEvaluation, type CopyTarget } from '../lib/index';
import { useDraft } from './useDraft';
import { LiveRegions, useAnnounce } from './components/LiveRegions';
import { InputPanel } from './components/InputPanel';
import { ParseSummary } from './components/ParseSummary';
import { ChaptersEditor } from './components/ChaptersEditor';
import { CopyBar } from './components/CopyBar';
import { HookEditor } from './components/HookEditor';
import { SummaryEditor } from './components/SummaryEditor';
import { HashtagEditor } from './components/HashtagEditor';
import { DescriptionPreview } from './components/DescriptionPreview';
import { SourceViewer, type SourceViewerHandle } from './components/SourceViewer';
import { ConfirmDialog } from './components/ConfirmDialog';
import { itemChecks } from './components/itemChecks';
import type { Common } from './components/ItemEditors';
import { copyText } from './platform/clipboard';
import { installCopyShortcuts } from './platform/shortcuts';
import { markEnd } from './platform/perf';

const TARGETS: readonly CopyTarget[] = ['hook', 'summary', 'chapters', 'hashtags', 'description'];
const NAMES: Record<CopyTarget, string> = { hook: 'Hook', summary: 'Summary', chapters: 'Chapters', hashtags: 'Hashtags', description: 'Full description' };

function readiness(t: CopyTarget, e: CopyEvaluation): string {
  if (e.state === 'ready') return `${NAMES[t]} ${t === 'chapters' || t === 'hashtags' ? 'are' : 'is'} ready to copy.`;
  if (e.state === 'empty') return `${NAMES[t]}: nothing to copy.`;
  const n = e.blocking.length;
  return `${NAMES[t]} can't be copied: ${n} ${n === 1 ? 'problem' : 'problems'}.`;
}

function Main() {
  const { state, evaluations, isChapterList, languageNote, actions } = useDraft();
  const announce = useAnnounce();
  const [cited, setCited] = useState<readonly number[]>([]);
  const [confirming, setConfirming] = useState(false);
  const viewer = useRef<SourceViewerHandle>(null);
  const show = useCallback((c: readonly number[]) => viewer.current?.show(c), []);
  const segments = state.parse?.ok ? state.parse.transcript.segments : [];
  const evalRef = useRef(evaluations);
  evalRef.current = evaluations;

  // generate:end / edit:end after the re-check for the new draft is committed.
  useEffect(() => { if (state.generation > 0) markEnd('generate'); }, [state.generation, evaluations]);
  useEffect(() => { markEnd('edit'); }, [state.draft]);
  // Citations point into the previous transcript after a new generation.
  useEffect(() => { setCited([]); }, [state.generation]);

  // Announce only changes in readiness after edits (not every keystroke).
  const prev = useRef<{ gen: number; states: Record<string, string> } | null>(null);
  useEffect(() => {
    if (!evaluations) return;
    const states = Object.fromEntries(TARGETS.map((t) => [t, `${evaluations[t].state}:${evaluations[t].blocking.length}`]));
    const p = prev.current;
    prev.current = { gen: state.generation, states };
    if (!p || p.gen !== state.generation) return;
    const changed = TARGETS.filter((t) => p.states[t] !== states[t]);
    if (changed.length) announce('status', changed.map((t) => readiness(t, evaluations[t])).join(' '));
  }, [evaluations, state.generation, announce]);

  const copy = useCallback(async (t: CopyTarget) => {
    const e = evalRef.current?.[t];
    if (!e) { announce('alert', 'Nothing was copied: generate a draft first.'); return; }
    if (e.state !== 'ready') { announce('alert', copyConfirmation(e)); return; }
    const ok = await copyText(e.text);
    if (ok) announce('status', copyConfirmation(e));
    else announce('alert', 'Nothing was copied: the browser did not allow access to the clipboard.');
  }, [announce]);

  useEffect(() => installCopyShortcuts((t) => { void copy(t); }), [copy]);

  const onGenerate = () => {
    if (state.draft?.dirty) setConfirming(true);
    else actions.generate();
  };

  const checks = useMemo(() => (state.draft && evaluations ? itemChecks(state.draft, evaluations) : new Map()), [state.draft, evaluations]);
  const common: Common = { segments, onShow: show, checks, onEdit: actions.edit, onApprove: actions.approve, onFix: actions.fix };

  return (
    <div className="layout">
      <div className="col">
        <InputPanel
          input={state.input} title={state.title} durationText={state.durationText} language={state.language}
          hasDraft={state.draft !== null && state.draft.origin === 'generated'} isChapterList={isChapterList} languageNote={languageNote}
          onInput={actions.setInput} onTitle={actions.setTitle} onDuration={actions.setDuration}
          onLanguage={actions.setLanguage} onGenerate={onGenerate}
          onFileError={(err) => announce('alert', err.message)}
        />
        <ParseSummary parse={state.parse} generation={state.generation} />
        {segments.length > 0 && <SourceViewer ref={viewer} segments={segments} cited={cited} onCite={setCited} />}
      </div>
      <div className="col">
        {state.draft && evaluations ? (
          <>
            <HookEditor {...common} items={state.draft.hook} note={state.draft.sectionNotes.hook} />
            <SummaryEditor {...common} items={state.draft.summary} note={state.draft.sectionNotes.summary}
              onAdd={() => actions.add('summary', state.draft!.summary.at(-1)?.id ?? null)} onRemove={actions.remove} />
            <ChaptersEditor draft={state.draft} evaluation={evaluations.chapters} c={common} onAdd={(id) => actions.add('chapter', id)} onRemove={actions.remove} />
            <HashtagEditor {...common} items={state.draft.hashtags} note={state.draft.sectionNotes.hashtags}
              total={countHashtags(state.title) + countHashtags(evaluations.description.text)} inTitle={countHashtags(state.title)}
              cap={state.draft.hashtagCap} onCap={actions.cap}
              onAdd={() => actions.add('hashtag', state.draft!.hashtags.at(-1)?.id ?? null)} onRemove={actions.remove} />
            <DescriptionPreview evaluation={evaluations.description} />
            <CopyBar targets={TARGETS} evaluations={evaluations} onCopy={(t) => { void copy(t); }} />
          </>
        ) : (
          <section className="panel"><h2>Output</h2><p className="muted">The hook, summary, chapters and hashtags appear here after you generate.</p></section>
        )}
      </div>
      <ConfirmDialog open={confirming} onCancel={() => setConfirming(false)}
        onConfirm={() => { setConfirming(false); actions.generate(); }} />
    </div>
  );
}

export function App() {
  return (
    <LiveRegions>
      <header className="app-header">
        <h1>Description &amp; Chapters Generator</h1>
        <p className="muted">Everything stays on this device. Nothing is uploaded or saved.</p>
      </header>
      <main>
        <Main />
      </main>
    </LiveRegions>
  );
}
