import type { Segment } from '../../lib/index';

/** "Source: 4:15–4:32" link-button (FR-009). */
export function SourceLink({ id, item, citations, segments, onShow }: {
  id: string; item: string; citations: readonly number[]; segments: readonly Segment[]; onShow: (c: readonly number[]) => void;
}) {
  if (citations.length === 0) return null;
  const first = segments[citations[0]!]!;
  const last = segments[citations[citations.length - 1]!]!;
  const label = citations.length === 1 ? first.label : `${first.label.split('–')[0]}–${(last.label.split('–')[1] ?? last.label)}`;
  return (
    <button type="button" className="link" data-testid={`source-${id}`} onClick={() => onShow(citations)}>
      <span className="sr-only">Show source for {item}. </span>Source: {label}
    </button>
  );
}
