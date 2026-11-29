import { useCallback, useEffect, useRef } from 'react';
import { copyConfirmation, type CopyTarget } from '../lib/index';
import { useDraft } from './useDraft';
import { LiveRegions, useAnnounce } from './components/LiveRegions';
import { InputPanel } from './components/InputPanel';
import { ParseSummary } from './components/ParseSummary';
import { ChaptersEditor } from './components/ChaptersEditor';
import { CopyBar } from './components/CopyBar';
import { copyText } from './platform/clipboard';
import { installCopyShortcuts } from './platform/shortcuts';
import { markEnd } from './platform/perf';

const TARGETS: readonly CopyTarget[] = ['chapters'];

function Main() {
  const { state, evaluations, isChapterList, languageNote, actions } = useDraft();
  const announce = useAnnounce();
  const evalRef = useRef(evaluations);
  evalRef.current = evaluations;

  // generate:end after the copy states for a new draft are committed.
  useEffect(() => { if (state.generation > 0) markEnd('generate'); }, [state.generation, evaluations]);

  const copy = useCallback(async (t: CopyTarget) => {
    const e = evalRef.current?.[t];
    if (!e) { announce('alert', 'Nothing was copied: generate a draft first.'); return; }
    if (e.state !== 'ready') { announce('alert', copyConfirmation(e)); return; }
    const ok = await copyText(e.text);
    if (ok) announce('status', copyConfirmation(e));
    else announce('alert', 'Nothing was copied: the browser did not allow access to the clipboard.');
  }, [announce]);

  useEffect(() => installCopyShortcuts((t) => { void copy(t); }), [copy]);

  return (
    <div className="layout">
      <div className="col">
        <InputPanel
          input={state.input} title={state.title} durationText={state.durationText} language={state.language}
          hasDraft={state.draft !== null} isChapterList={isChapterList} languageNote={languageNote}
          onInput={actions.setInput} onTitle={actions.setTitle} onDuration={actions.setDuration}
          onLanguage={actions.setLanguage} onGenerate={actions.generate}
          onFileError={(err) => announce('alert', err.message)}
        />
        <ParseSummary parse={state.parse} generation={state.generation} />
      </div>
      <div className="col">
        {state.draft && evaluations ? (
          <>
            <ChaptersEditor draft={state.draft} evaluation={evaluations.chapters} />
            <CopyBar targets={TARGETS} evaluations={evaluations} onCopy={(t) => { void copy(t); }} />
          </>
        ) : (
          <section className="panel"><h2>Output</h2><p className="muted">The chapters and description appear here after you generate.</p></section>
        )}
      </div>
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
