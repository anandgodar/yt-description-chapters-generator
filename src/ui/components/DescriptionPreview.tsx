import { RULES, type CopyEvaluation } from '../../lib/index';

export function DescriptionPreview({ evaluation }: { evaluation: CopyEvaluation }) {
  const over = evaluation.blocking.some((b) => b.ruleId === 'description.max-bytes');
  const bytes = evaluation.bytes.toLocaleString('en-US');
  return (
    <section className="panel" aria-labelledby="desc-h">
      <h2 id="desc-h">Full description</h2>
      <textarea data-testid="description-preview" aria-label="Full description preview" dir="auto" readOnly rows={12} value={evaluation.text} />
      <p className={over ? 'error' : 'hint'} data-testid="byte-meter">
        {bytes} / {RULES.descriptionMaxBytes.value.toLocaleString('en-US')} bytes{over ? ` — ${(evaluation.bytes - RULES.descriptionMaxBytes.value).toLocaleString('en-US')} bytes over the limit` : ''}
      </p>
    </section>
  );
}
