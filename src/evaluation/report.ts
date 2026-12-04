import type { EvaluationReport } from './runner';

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/** Human-readable evaluation report for the terminal. */
export function formatReport(report: EvaluationReport): string {
  const lines: string[] = [];
  lines.push(
    `Provider: ${report.provider}  Model: ${report.model}  Prompt: ${report.promptVersion}`,
  );
  lines.push(`Dataset: ${report.dataset}  Samples: ${report.samples.length}`);
  lines.push('');

  lines.push('Per sample:');
  for (const sample of report.samples) {
    const verdict = sample.error
      ? `ERROR (${sample.error.code})`
      : sample.fields.status
        ? 'status OK'
        : 'status MISMATCH';
    const detail = sample.error
      ? ` ${sample.error.message}`
      : ` attempts=${sample.attempts}`;
    const cost =
      sample.costUsd == null ? 'cost=unknown' : `cost=$${sample.costUsd.toFixed(6)}`;
    lines.push(
      `  ${sample.file.padEnd(18)} expected=${sample.expectedStatus.padEnd(8)} got=${String(
        sample.status,
      ).padEnd(8)} ${verdict}${detail} tokens=${sample.usage.totalTokens} ${cost}`,
    );
  }
  lines.push('');

  lines.push('Field accuracy:');
  for (const field of report.fieldAccuracy) {
    lines.push(
      `  ${field.field.padEnd(16)} ${String(field.correct).padStart(2)}/${String(
        field.total,
      ).padEnd(2)}  ${pct(field.accuracy)}`,
    );
  }
  lines.push('');

  lines.push(
    `Rejection cause accuracy: ${report.rejectionAccuracy.correct}/${report.rejectionAccuracy.total}  ${pct(
      report.rejectionAccuracy.accuracy,
    )}`,
  );
  lines.push(
    `Tokens: prompt=${report.totals.promptTokens} completion=${report.totals.completionTokens} total=${report.totals.totalTokens}`,
  );
  const cost =
    report.totals.costUsd == null ? 'unknown' : `$${report.totals.costUsd.toFixed(6)}`;
  lines.push(
    `Estimated cost: ${cost}${report.totals.pricingApproximate ? ' (approximate pricing)' : ''}`,
  );

  return lines.join('\n');
}
