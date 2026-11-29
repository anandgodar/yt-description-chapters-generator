import type { CopyEvaluation, Draft, Segment } from '../../lib/index';
import { StatusList } from './StatusList';
import { SourceLink } from './SourceLink';

export function ChaptersEditor({ draft, evaluation, segments, onShow }: {
  draft: Draft; evaluation: CopyEvaluation; segments: readonly Segment[]; onShow: (c: readonly number[]) => void;
}) {
  const state = draft.chaptersState;
  const rows = [...evaluation.blocking.filter((b) => b.ruleId.startsWith('chapters.')), ...evaluation.notes]
    .map((r, i) => ({ id: `chapters-status-${i}`, result: r }));
  return (
    <section className="panel" aria-labelledby="chapters-h">
      <h2 id="chapters-h">Chapters</h2>
      {state.kind !== 'ok' ? (
        <p className="blocked-state" data-testid="chapters-blocked"><span aria-hidden="true">✕ </span>{state.message}</p>
      ) : (
        <>
          {draft.origin === 'existing-list' && draft.sectionNotes.chapters && <p className="note">{draft.sectionNotes.chapters}</p>}
          <ol className="chapter-list">
            {draft.chapters.map((c, i) => (
              <li key={c.id} className="chapter-row">
                <label className="sr-only" htmlFor={`chapter-${i + 1}-time`}>Chapter {i + 1} time</label>
                <input id={`chapter-${i + 1}-time`} data-testid={`chapter-${i + 1}-time`} className="time" value={c.timeText} readOnly />
                <label className="sr-only" htmlFor={`chapter-${i + 1}-title`}>Chapter {i + 1} title</label>
                <input id={`chapter-${i + 1}-title`} data-testid={`chapter-${i + 1}-title`} dir="auto" value={c.title} readOnly />
                <SourceLink id={c.id} item={`chapter ${i + 1}`} citations={c.citations} segments={segments} onShow={onShow} />
                {c.status === 'flagged' && <p className="flag" id={`${c.id}-flag`}><span aria-hidden="true">⚑ </span>Flagged: {c.title === '' ? 'No title found in this section.' : `Not found in the cited transcript: ${c.grounding?.missing.join(', ')}.`} This chapter is left out of copies until you edit or approve it.</p>}
              </li>
            ))}
          </ol>
          <StatusList rows={rows} label="Chapter checks" />
        </>
      )}
    </section>
  );
}
