import type { LineItem } from '../../lib/index';
import { LineList, type Common } from './ItemEditors';

export function HookEditor(p: Common & { items: readonly LineItem[]; note: string | null }) {
  return (
    <section className="panel" aria-labelledby="hook-h">
      <h2 id="hook-h">Hook</h2>
      <LineList {...p} kind="hook" name="Hook sentence" />
    </section>
  );
}
