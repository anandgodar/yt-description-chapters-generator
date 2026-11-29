import { useEffect } from 'react';
import type { ParseResult } from '../../lib/index';
import { useAnnounce } from './LiveRegions';

export function ParseSummary({ parse, generation }: { parse: ParseResult | null; generation: number }) {
  const announce = useAnnounce();
  useEffect(() => {
    if (!parse) return;
    if (parse.ok) announce('status', parse.summary.message);
    else announce('alert', parse.error.message);
  }, [parse, generation, announce]);
  if (!parse) return <p className="parse-summary muted" data-testid="parse-summary">Paste or load a transcript, enter a title, then press Generate.</p>;
  return (
    <div className="parse-summary" data-testid="parse-summary">
      {parse.ok ? (
        <>
          <p>{parse.summary.message}</p>
          {parse.transcript.notes.map((n) => <p key={n} className="muted">{n}</p>)}
        </>
      ) : (
        <p className="error"><span aria-hidden="true">✕ </span>{parse.error.message}</p>
      )}
    </div>
  );
}
