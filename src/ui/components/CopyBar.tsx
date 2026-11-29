import type { CopyEvaluation, CopyTarget } from '../../lib/index';
import { ARIA_SHORTCUTS } from '../platform/shortcuts';
import { StatusList } from './StatusList';

const LABELS: Record<CopyTarget, string> = {
  hook: 'Copy hook', summary: 'Copy summary', chapters: 'Copy chapters', hashtags: 'Copy hashtags', description: 'Copy full description',
};

export function stateWord(e: CopyEvaluation): string {
  return e.state === 'ready' ? 'Ready' : e.state === 'blocked' ? 'Blocked' : 'Empty';
}

export function CopyBar({ targets, evaluations, onCopy }: {
  targets: readonly CopyTarget[]; evaluations: Record<CopyTarget, CopyEvaluation>; onCopy: (t: CopyTarget) => void;
}) {
  return (
    <section className="panel copy-bar" aria-labelledby="copy-h">
      <h2 id="copy-h">Copy</h2>
      <ul>
        {targets.map((t) => {
          const e = evaluations[t];
          const n = e.blocking.length;
          const reason = e.state === 'blocked' ? `Blocked: ${n} ${n === 1 ? 'problem' : 'problems'}.` : e.state === 'empty' ? 'Nothing to copy.' : 'Ready to copy.';
          return (
            <li key={t}>
              <button type="button" data-testid={`copy-${t}`} aria-keyshortcuts={ARIA_SHORTCUTS[t]}
                aria-disabled={e.state === 'ready' ? undefined : 'true'} aria-describedby={`copy-${t}-reason`}
                className={e.state === 'ready' ? 'primary' : 'disabled'} onClick={() => onCopy(t)}>
                {LABELS[t]} <kbd>{ARIA_SHORTCUTS[t]}</kbd>
              </button>
              <span id={`copy-${t}-reason`} data-testid={`copy-${t}-state`} className={`state state-${e.state}`}>
                <span aria-hidden="true">{e.state === 'ready' ? '✓ ' : e.state === 'blocked' ? '✕ ' : '– '}</span>{reason}
              </span>
              <StatusList rows={[...e.blocking, ...e.notes].map((r, i) => ({ id: `copy-${t}-check-${i}`, result: r }))} label={`${LABELS[t].replace('Copy ', '')} checks`} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
