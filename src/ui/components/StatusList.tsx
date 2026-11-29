import type { CheckFix, CheckResult } from '../../lib/index';

export interface StatusRow { readonly id: string; readonly result: CheckResult }

const ICON = { blocking: '✕', note: 'ⓘ' } as const;
const WORD = { blocking: 'Blocked', note: 'Note' } as const;

/** Each row: icon + text word + message — never colour alone (FR-029). Fix buttons apply only when pressed (FR-015). */
export function StatusList({ rows, label, onFix }: { rows: readonly StatusRow[]; label?: string; onFix?: (fix: CheckFix) => void }) {
  if (rows.length === 0) return null;
  return (
    <ul className="status-list" aria-label={label}>
      {rows.map(({ id, result }) => {
        const sev = result.status === 'fail' && result.severity === 'blocking' ? 'blocking' : 'note';
        return (
          <li key={id} id={id} className={`status status-${sev}`}>
            <span aria-hidden="true" className="status-icon">{ICON[sev]}</span>
            <span className="status-word">{WORD[sev]}:</span> <span className="status-message">{result.message}</span>
            {onFix && result.fix && (
              <button type="button" className="small" data-testid={`fix-${result.fix.itemId}`} aria-label={result.fix.label}
                onClick={() => onFix(result.fix!)}>{result.fix.label.replace(/ in .*$/, "")}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ApproveButton({ id, item, onApprove }: { id: string; item: string; onApprove: (id: string) => void }) {
  return <button type="button" className="small" data-testid={`approve-${id}`} aria-label={`Approve ${item}`} onClick={() => onApprove(id)}>Approve</button>;
}
