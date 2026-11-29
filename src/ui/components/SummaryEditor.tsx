import type { LineItem } from '../../lib/index';
import { LineList, type Common } from './ItemEditors';

export function SummaryEditor(p: Common & { items: readonly LineItem[]; note: string | null; onAdd: () => void; onRemove: (id: string) => void }) {
  return (
    <section className="panel" aria-labelledby="summary-h">
      <h2 id="summary-h">Summary</h2>
      <LineList items={p.items} kind="summary" name="Summary line" note={p.note} c={p} onRemove={p.onRemove} />
      <button type="button" className="small add" onClick={p.onAdd}>Add summary line</button>
    </section>
  );
}
