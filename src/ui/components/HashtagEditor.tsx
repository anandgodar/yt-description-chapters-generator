import type { HashtagItem } from '../../lib/index';
import { FlagLabel, type Common } from './ItemEditors';
import { SourceLink } from './SourceLink';

export function HashtagEditor(p: Common & { items: readonly HashtagItem[]; note: string | null; total: number; inTitle: number }) {
  return (
    <section className="panel" aria-labelledby="hashtags-h">
      <h2 id="hashtags-h">Hashtags</h2>
      <p className="hint" data-testid="hashtag-total">{p.total} of 60 ({p.inTitle} in title)</p>
      {p.items.length === 0 ? <p className="note">{p.note ?? 'No hashtags.'}</p> : (
        <ol className="items">
          {p.items.map((it, i) => (
            <li key={it.id} className="item-row">
              <label htmlFor={`hashtag-${i + 1}`}>Hashtag {i + 1}</label>
              <input id={`hashtag-${i + 1}`} data-testid={`hashtag-${i + 1}`} dir="auto" value={it.text} readOnly />
              <SourceLink id={it.id} item={`hashtag ${i + 1}`} citations={it.citations} segments={p.segments} onShow={p.onShow} />
              <FlagLabel item={it} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
