import type { LineItem } from '../../lib/index';
import { LineList, type Common } from './ItemEditors';

/** Hook lines can be edited but not added or removed (FR-020). */
export function HookEditor(p: Common & { items: readonly LineItem[]; note: string | null }) {
  return (
    <section className="panel" aria-labelledby="hook-h">
      <h2 id="hook-h">Hook</h2>
      <LineList items={p.items} kind="hook" name="Hook sentence" note={p.note} c={p} />
    </section>
  );
}
