import { useEffect, useRef } from 'react';

/** Native <dialog> with showModal(): Cancel is focused first, Escape cancels (R-17, FR-025). */
export function ConfirmDialog({ open, onConfirm, onCancel }: { open: boolean; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); cancel.current?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby="confirm-h" aria-describedby="confirm-p" data-testid="confirm-dialog"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id="confirm-h">Replace your edits?</h2>
      <p id="confirm-p">Regenerating builds a new draft from the transcript and replaces every edit you made.</p>
      <div className="dialog-actions">
        <button ref={cancel} type="button" data-testid="confirm-cancel" onClick={onCancel}>Cancel</button>
        <button type="button" className="primary" data-testid="confirm-ok" onClick={onConfirm}>Replace edits and regenerate</button>
      </div>
    </dialog>
  );
}
