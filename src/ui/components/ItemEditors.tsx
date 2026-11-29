import type { HashtagItem, LineItem, Segment } from '../../lib/index';
import { SourceLink } from './SourceLink';

export interface Common {
  segments: readonly Segment[];
  onShow: (c: readonly number[]) => void;
}

export function FlagLabel({ item }: { item: LineItem | HashtagItem }) {
  if (item.status !== 'flagged') return null;
  const words = item.grounding?.missing.join(', ') ?? '';
  return (
    <p className="flag" id={`${item.id}-flag`}>
      <span aria-hidden="true">⚑ </span>Flagged: Not found in the cited transcript: {words}. This line is left out of copies until you edit or approve it.
    </p>
  );
}

export function LineList({ items, kind, name, note, ...c }: Common & { items: readonly LineItem[]; kind: 'hook' | 'summary'; name: string; note: string | null }) {
  if (items.length === 0) return <p className="note">{note ?? 'Nothing here.'}</p>;
  return (
    <ol className="items">
      {items.map((it, i) => (
        <li key={it.id} className="item-row">
          <label htmlFor={`${kind}-${i + 1}`}>{name} {i + 1}</label>
          <input id={`${kind}-${i + 1}`} data-testid={`${kind}-${i + 1}`} dir="auto" value={it.text} readOnly
            aria-describedby={it.status === 'flagged' ? `${it.id}-flag` : undefined} />
          <SourceLink id={it.id} item={`${name.toLowerCase()} ${i + 1}`} citations={it.citations} segments={c.segments} onShow={c.onShow} />
          <FlagLabel item={it} />
        </li>
      ))}
    </ol>
  );
}
