import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface GroundTruthLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface GroundTruth {
  file: string;
  status: 'accepted' | 'rejected';
  rejection_reason: string | null;
  supplier_name: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  currency: string | null;
  total: number | null;
  tax_amount: number | null;
  line_items: GroundTruthLineItem[];
}

export interface DatasetSample {
  file: string;
  text: string;
  expected: GroundTruth;
}

export const DEFAULT_DATASET_DIR = 'samples_v0.1';

/** Load the invoice texts and their expected results. */
export function loadDataset(datasetDir = join(process.cwd(), DEFAULT_DATASET_DIR)): DatasetSample[] {
  const expected = JSON.parse(
    readFileSync(join(datasetDir, 'expected.json'), 'utf8'),
  ) as GroundTruth[];

  return expected.map((entry) => ({
    file: entry.file,
    text: readFileSync(join(datasetDir, 'invoices', entry.file), 'utf8'),
    expected: entry,
  }));
}
