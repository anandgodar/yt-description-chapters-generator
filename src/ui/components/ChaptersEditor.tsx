import type { CopyEvaluation, Draft, Segment } from '../../lib/index';
import { ApproveButton, StatusList } from './StatusList';
import { SourceLink } from './SourceLink';
import { isBlocking } from './itemChecks';
import type { Common } from './ItemEditors';

export function ChaptersEditor({ draft, evaluation, c, onAdd, onRemove }: {
  draft: Draft; evaluation: CopyEvaluation; c: Common & { segments: readonly Segment[] };
  onAdd: (afterId: string | null) => void; onRemove: (id: string) => void;
}) {
  const state = draft.chaptersState;
  const listRows = [...evaluation.blocking.filter((b) => b.ruleId.startsWith('chapters.')), ...evaluation.notes]
    .map((r, i) => ({ id: `chapters-status-${i}`, result: r }));
  return (
    <section className="panel" aria-labelledby="chapters-h">
      <h2 id="chapters-h">Chapters</h2>
      {state.kind !== 'ok' ? (
        <p className="blocked-state" data-testid="chapters-blocked"><span aria-hidden="true">✕ </span>{state.message}</p>
      ) : (
        <>
          {draft.origin === 'existing-list' && draft.sectionNotes.chapters && <p className="note"><span aria-hidden="true">ⓘ </span>{draft.sectionNotes.chapters}</p>}
          <ol className="chapter-list">
            {draft.chapters.map((ch, i) => {
              const n = i + 1;
              const checks = c.checks.get(ch.id) ?? [];
              const rows = checks.map((r, k) => ({ id: `${ch.id}-check-${k}`, result: r }));
              const described = [...(ch.status === 'flagged' ? [`${ch.id}-flag`] : []), ...rows.map((r) => r.id)].join(' ') || undefined;
              const invalid = isBlocking(checks) ? true : undefined;
              return (
                <li key={ch.id} className="chapter-row">
                  <label className="sr-only" htmlFor={`chapter-${n}-time`}>Chapter {n} time</label>
                  <input id={`chapter-${n}-time`} data-testid={`chapter-${n}-time`} className="time" value={ch.timeText}
                    aria-describedby={described} aria-invalid={invalid} onChange={(e) => c.onEdit(ch.id, { timeText: e.target.value })} />
                  <label className="sr-only" htmlFor={`chapter-${n}-title`}>Chapter {n} title</label>
                  <input id={`chapter-${n}-title`} data-testid={`chapter-${n}-title`} dir="auto" value={ch.title}
                    aria-describedby={described} aria-invalid={invalid} onChange={(e) => c.onEdit(ch.id, { title: e.target.value })} />
                  <div className="row-actions">
                    <SourceLink id={ch.id} item={`chapter ${n}`} citations={ch.citations} segments={c.segments} onShow={c.onShow} />
                    {ch.status === 'flagged' && <ApproveButton id={ch.id} item={`chapter ${n}`} onApprove={c.onApprove} />}
                    <button type="button" className="small" aria-label={`Add chapter after chapter ${n}`} onClick={() => onAdd(ch.id)}>Add chapter after</button>
                    <button type="button" className="small" aria-label={`Remove chapter ${n}`} onClick={() => onRemove(ch.id)}>Remove</button>
                  </div>
                  {ch.status === 'flagged' && (
                    <p className="flag" id={`${ch.id}-flag`}><span aria-hidden="true">⚑ </span>Flagged: {ch.title === '' ? 'No title found in this section.' : `Not found in the cited transcript: ${ch.grounding?.missing.join(', ')}.`} This chapter is left out of copies until you edit or approve it.</p>
                  )}
                  <StatusList rows={rows} onFix={c.onFix} />
                </li>
              );
            })}
          </ol>
          {draft.chapters.length === 0 && <button type="button" className="small add" onClick={() => onAdd(null)}>Add chapter</button>}
          <StatusList rows={listRows} label="Chapter checks" />
        </>
      )}
    </section>
  );
}
