import type { CheckResult } from '../../lib/index';

export interface StatusRow { readonly id: string; readonly result: CheckResult }

const ICON = { blocking: '✕', note: 'ⓘ' } as const;
const WORD = { blocking: 'Blocked', note: 'Note' } as const;

/** Each row: icon + text word + message — never colour alone (FR-029). */
export function StatusList({ rows, label }: { rows: readonly StatusRow[]; label?: string }) {
  if (rows.length === 0) return null;
  return (
    <ul className="status-list" aria-label={label}>
      {rows.map(({ id, result }) => {
        const sev = result.status === 'fail' && result.severity === 'blocking' ? 'blocking' : 'note';
        return (
          <li key={id} id={id} className={`status status-${sev}`}>
            <span aria-hidden="true" className="status-icon">{ICON[sev]}</span>
            <span className="status-word">{WORD[sev]}:</span> <span className="status-message">{result.message}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function ReadyRow({ text }: { text: string }) {
  return (
    <p className="status status-ready"><span aria-hidden="true" className="status-icon">✓</span> <span className="status-word">Ready:</span> {text}</p>
  );
}
