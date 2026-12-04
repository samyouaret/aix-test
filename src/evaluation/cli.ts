import 'dotenv/config';
import { writeFileSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { createProvider } from '../ai/provider/provider.factory';
import { DEFAULT_DATASET_DIR, loadDataset } from './dataset.loader';
import { formatReport } from './report';
import { EvaluationRunner } from './runner';

const REPORT_FILE = 'evaluation-report.json';

async function main(): Promise<void> {
  const provider = createProvider(new ConfigService());
  const samples = loadDataset();
  const report = await new EvaluationRunner(provider).run(samples, DEFAULT_DATASET_DIR);

  console.log(formatReport(report));
  writeFileSync(REPORT_FILE, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nWrote ${REPORT_FILE}`);

  const failed = report.samples.filter((sample) => sample.error).length;
  process.exitCode = failed === samples.length ? 1 : 0;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
