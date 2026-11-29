import { useId, useRef } from 'react';
import { charCount, parseDuration, validateTitle, type Language, type ParseError } from '../../lib/index';
import { readTranscriptFile } from '../platform/file';
import { StatusList } from './StatusList';

interface Props {
  input: string;
  title: string;
  durationText: string;
  language: Language;
  hasDraft: boolean;
  isChapterList: boolean;
  languageNote: boolean;
  onInput: (t: string) => void;
  onTitle: (t: string) => void;
  onDuration: (t: string) => void;
  onLanguage: (l: Language) => void;
  onGenerate: () => void;
  onFileError: (e: ParseError) => void;
}

export function InputPanel(p: Props) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const titleChecks = validateTitle(p.title);
  const titleIds = titleChecks.map((_, i) => `${id}-title-${i}`);
  const dur = parseDuration(p.durationText);
  const durError = dur && 'error' in dur ? dur.error : null;

  return (
    <section className="panel input-panel" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>Transcript and video details</h2>
      <div className="field">
        <label htmlFor={`${id}-file`}>Load transcript file</label>
        <input ref={fileRef} id={`${id}-file`} data-testid="file-input" type="file" accept=".srt,.vtt,.txt,text/plain"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = await readTranscriptFile(f);
            if ('error' in r) p.onFileError(r.error); else p.onInput(r.text);
          }} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-t`}>Transcript</label>
        <textarea id={`${id}-t`} data-testid="transcript" dir="auto" rows={10} value={p.input}
          spellCheck={false} onChange={(e) => p.onInput(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-title`}>Video title (required, up to 100 characters)</label>
        <input id={`${id}-title`} data-testid="title" dir="auto" type="text" value={p.title}
          aria-describedby={[`${id}-count`, ...titleIds].join(' ')}
          aria-invalid={titleChecks.length > 0 && p.title !== '' ? true : undefined}
          onChange={(e) => p.onTitle(e.target.value)} />
        <p id={`${id}-count`} className="hint">{charCount(p.title)} / 100</p>
        {p.title !== '' && <StatusList rows={titleChecks.map((r, i) => ({ id: titleIds[i]!, result: r }))} />}
      </div>
      <div className="field">
        <label htmlFor={`${id}-dur`}>Video duration (optional, like 12:30)</label>
        <input id={`${id}-dur`} data-testid="duration" type="text" inputMode="numeric" value={p.durationText}
          aria-describedby={durError ? `${id}-dur-err` : undefined} aria-invalid={durError ? true : undefined}
          onChange={(e) => p.onDuration(e.target.value)} />
        {durError && <p id={`${id}-dur-err`} className="error"><span aria-hidden="true">✕ </span>{durError}</p>}
      </div>
      <div className="field">
        <label htmlFor={`${id}-lang`}>Transcript language</label>
        <select id={`${id}-lang`} data-testid="language" value={p.language} aria-describedby={`${id}-lang-hint`}
          onChange={(e) => p.onLanguage(e.target.value as Language)}>
          <option value="en">English</option>
          <option value="other">Other</option>
        </select>
        <p id={`${id}-lang-hint`} className="hint">Choose Other if the transcript is not in English. Other uses no word lists.</p>
        {p.languageNote && <p className="note" data-testid="language-note"><span aria-hidden="true">ⓘ </span>Regenerate to use the new language.</p>}
      </div>
      {!p.isChapterList && (
        <button type="button" data-testid="generate" className="primary" onClick={p.onGenerate} disabled={p.input.trim() === ''}>
          {p.hasDraft ? 'Regenerate' : 'Generate'}
        </button>
      )}
    </section>
  );
}
