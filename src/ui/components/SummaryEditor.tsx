import type { LineItem } from '../../lib/index';
import { LineList, type Common } from './ItemEditors';

export function SummaryEditor(p: Common & { items: readonly LineItem[]; note: string | null }) {
  return (
    <section className="panel" aria-labelledby="summary-h">
      <h2 id="summary-h">Summary</h2>
      <LineList {...p} kind="summary" name="Summary line" />
    </section>
  );
}
