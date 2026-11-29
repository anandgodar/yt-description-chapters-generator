// Copy shortcuts Alt+Shift+H/S/C/T/D, matched on event.code (R-17).
import type { CopyTarget } from '../../lib/index';

const CODES: Record<string, CopyTarget> = { KeyH: 'hook', KeyS: 'summary', KeyC: 'chapters', KeyT: 'hashtags', KeyD: 'description' };

export const ARIA_SHORTCUTS: Record<CopyTarget, string> = {
  hook: 'Alt+Shift+H', summary: 'Alt+Shift+S', chapters: 'Alt+Shift+C', hashtags: 'Alt+Shift+T', description: 'Alt+Shift+D',
};

export function installCopyShortcuts(onCopy: (t: CopyTarget) => void): () => void {
  const handler = (e: KeyboardEvent) => {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    const target = CODES[e.code];
    if (!target) return;
    e.preventDefault();
    onCopy(target);
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
