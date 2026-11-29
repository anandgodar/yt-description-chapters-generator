import { useId } from 'react';
import type { HashtagItem } from '../../lib/index';
import { ItemRow, type Common } from './ItemEditors';

export function HashtagEditor(p: Common & {
  items: readonly HashtagItem[]; note: string | null; total: number; inTitle: number; cap: number;
  onAdd: () => void; onRemove: (id: string) => void; onCap: (n: number) => void;
}) {
  const id = useId();
  const included = p.items.filter((x) => x.status !== 'flagged').length;
  return (
    <section className="panel" aria-labelledby="hashtags-h">
      <h2 id="hashtags-h">Hashtags</h2>
      <p className="hint" data-testid="hashtag-total">{p.total} of 60 ({p.inTitle} in title)</p>
      {p.items.length === 0 ? <p className="note"><span aria-hidden="true">ⓘ </span>{p.note ?? 'No hashtags.'}</p> : (
        <ol className="items">
          {p.items.map((it, i) => (
            <ItemRow key={it.id} item={it} testid={`hashtag-${i + 1}`} name={`Hashtag ${i + 1}`} c={p} onRemove={() => p.onRemove(it.id)} />
          ))}
        </ol>
      )}
      <div className="cap-row">
        <label htmlFor={`${id}-cap`}>Hashtag limit</label>
        <input id={`${id}-cap`} data-testid="hashtag-cap" type="number" min={0} max={60} value={p.cap}
          aria-describedby={`${id}-cap-hint`} onChange={(e) => p.onCap(Number(e.target.value))} />
        <p id={`${id}-cap-hint`} className="hint">Raise it up to the point where the title plus the description holds 60 hashtags.</p>
      </div>
      <button type="button" className="small add" onClick={p.onAdd} disabled={included >= p.cap}>Add hashtag</button>
    </section>
  );
}
