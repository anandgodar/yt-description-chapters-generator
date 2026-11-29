import { forwardRef, useImperativeHandle, useRef } from 'react';
import type { Segment } from '../../lib/index';

export interface SourceViewerHandle { show: (citations: readonly number[]) => void }

/** Transcript segments; the cited ones get an outline and the text label "Cited". */
export const SourceViewer = forwardRef<SourceViewerHandle, { segments: readonly Segment[]; cited: readonly number[]; onCite: (c: readonly number[]) => void }>(
  function SourceViewer({ segments, cited, onCite }, ref) {
    const list = useRef<HTMLOListElement>(null);
    useImperativeHandle(ref, () => ({
      show(citations) {
        onCite(citations);
        requestAnimationFrame(() => {
          const el = list.current?.querySelector<HTMLElement>(`[data-testid="segment-${citations[0]}"]`);
          el?.scrollIntoView({ block: 'center' });
          el?.focus();
        });
      },
    }), [onCite]);
    const set = new Set(cited);
    return (
      <section className="panel source-viewer" aria-labelledby="sources-h">
        <h2 id="sources-h">Transcript sources</h2>
        <ol ref={list} className="segments" aria-label="Transcript sources">
          {segments.map((s) => (
            <li key={s.index} tabIndex={-1} data-testid={`segment-${s.index}`} dir="auto" className={set.has(s.index) ? 'segment cited' : 'segment'}>
              <span className="seg-label" dir="ltr">{s.label}</span>
              {set.has(s.index) && <strong className="cited-label" dir="ltr"> Cited</strong>}
              <span className="seg-text"> {s.text}</span>
            </li>
          ))}
        </ol>
      </section>
    );
  });
