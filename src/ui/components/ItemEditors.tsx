import type { CheckFix, HashtagItem, LineItem, Segment } from '../../lib/index';
import { SourceLink } from './SourceLink';
import { ApproveButton, StatusList } from './StatusList';
import { isBlocking, type ItemChecks } from './itemChecks';

export interface Common {
  segments: readonly Segment[];
  onShow: (c: readonly number[]) => void;
  checks: ItemChecks;
  onEdit: (id: string, patch: { text?: string; timeText?: string; title?: string }) => void;
  onApprove: (id: string) => void;
  onFix: (fix: CheckFix) => void;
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

/** One editable item row: input, source link, flag label, approve, status rows linked by aria-describedby. */
export function ItemRow({ item, testid, name, c, onRemove }: {
  item: LineItem | HashtagItem; testid: string; name: string; c: Common; onRemove?: () => void;
}) {
  const rows = (c.checks.get(item.id) ?? []).map((r, i) => ({ id: `${item.id}-check-${i}`, result: r }));
  const described = [...(item.status === 'flagged' ? [`${item.id}-flag`] : []), ...rows.map((r) => r.id)].join(' ') || undefined;
  return (
    <li className="item-row">
      <label htmlFor={testid}>{name}</label>
      <input id={testid} data-testid={testid} dir="auto" value={item.text} aria-describedby={described}
        aria-invalid={isBlocking(c.checks.get(item.id)) ? true : undefined}
        onChange={(e) => c.onEdit(item.id, { text: e.target.value })} />
      <div className="row-actions">
        <SourceLink id={item.id} item={name.toLowerCase()} citations={item.citations} segments={c.segments} onShow={c.onShow} />
        {item.status === 'flagged' && <ApproveButton id={item.id} item={name.toLowerCase()} onApprove={c.onApprove} />}
        {onRemove && <button type="button" className="small" aria-label={`Remove ${name.toLowerCase()}`} onClick={onRemove}>Remove</button>}
      </div>
      <FlagLabel item={item} />
      <StatusList rows={rows} onFix={c.onFix} />
    </li>
  );
}

export function LineList({ items, kind, name, note, c, onRemove }: {
  items: readonly LineItem[]; kind: 'hook' | 'summary'; name: string; note: string | null; c: Common; onRemove?: (id: string) => void;
}) {
  if (items.length === 0) return <p className="note"><span aria-hidden="true">ⓘ </span>{note ?? 'Nothing here.'}</p>;
  return (
    <ol className="items">
      {items.map((it, i) => (
        <ItemRow key={it.id} item={it} testid={`${kind}-${i + 1}`} name={`${name} ${i + 1}`} c={c}
          {...(onRemove ? { onRemove: () => onRemove(it.id) } : {})} />
      ))}
    </ol>
  );
}
