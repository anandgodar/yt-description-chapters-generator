// User Timing marks only (ui.md "Performance marks"): nothing shown, sent or stored.
export type PerfName = 'generate' | 'edit';

export function markStart(name: PerfName): void {
  performance.mark(`${name}:start`);
}

/** Sets `${name}:end` and a `${name}` measure from the latest start. */
export function markEnd(name: PerfName): void {
  if (performance.getEntriesByName(`${name}:start`, 'mark').length === 0) return;
  performance.mark(`${name}:end`);
  try {
    performance.measure(name, `${name}:start`, `${name}:end`);
  } catch {
    // no start mark
  }
  performance.clearMarks(`${name}:start`);
}
