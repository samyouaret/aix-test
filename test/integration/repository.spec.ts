import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { DatabaseService } from '../../src/invoices/db/database.service';
import { InvoiceRepository } from '../../src/invoices/db/repository';
import { ACCEPTED_DECISION, makeExtractionResult } from '../helpers/fixtures';
import { startTestDatabase, type TestDatabase } from '../helpers/postgres';

jest.setTimeout(180000);

describe('InvoiceRepository (integration)', () => {
  let db: TestDatabase;
  let database: DatabaseService;
  let repo: InvoiceRepository;
  let pool: Pool;

  const identity = (hash: string) => ({
    inputHash: hash,
    model: 'fake-model',
    promptVersion: 'extraction-v2',
  });

  beforeAll(async () => {
    db = await startTestDatabase();
    database = new DatabaseService(new ConfigService({ DATABASE_URL: db.url }));
    repo = new InvoiceRepository(database);
    pool = new Pool({ connectionString: db.url });
  });

  afterAll(async () => {
    if (pool) await pool.end();
    if (database) await database.onModuleDestroy();
    if (db) await db.stop();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE TABLE invoice_line_items, invoices');
  });

  it('persists a completed outcome with ordered line items', async () => {
    const stored = await repo.insertCompleted(
      identity('h1'),
      makeExtractionResult(),
      ACCEPTED_DECISION,
      'raw',
    );
    expect(stored.created).toBe(true);
    expect(stored.invoice.status).toBe('accepted');
    expect(stored.invoice.total).toBe('1842.30');
    expect(stored.lineItems.map((l) => l.description)).toEqual([
      'A4 copy paper',
      'Blue pens',
      'Desk organiser',
    ]);
    expect(stored.lineItems.map((l) => l.position)).toEqual([0, 1, 2]);
  });

  it('is idempotent for the same processing identity', async () => {
    const first = await repo.insertCompleted(
      identity('h1'),
      makeExtractionResult(),
      ACCEPTED_DECISION,
      'raw',
    );
    const second = await repo.insertCompleted(
      identity('h1'),
      makeExtractionResult(),
      ACCEPTED_DECISION,
      'raw',
    );
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.invoice.id).toBe(first.invoice.id);
  });

  it('handles concurrent duplicate submissions via the unique index', async () => {
    const [a, b] = await Promise.all([
      repo.insertCompleted(identity('h1'), makeExtractionResult(), ACCEPTED_DECISION, 'raw'),
      repo.insertCompleted(identity('h1'), makeExtractionResult(), ACCEPTED_DECISION, 'raw'),
    ]);
    expect(a.invoice.id).toBe(b.invoice.id);
    expect([a.created, b.created].filter(Boolean)).toHaveLength(1);
    const count = await pool.query<{ n: number }>('SELECT count(*)::int AS n FROM invoices');
    expect(count.rows[0].n).toBe(1);
  });

  it('records technical failures without blocking a later completed result', async () => {
    await repo.insertFailure(identity('h1'), { code: 'provider_unavailable', message: 'down' }, 'raw');
    await repo.insertFailure(identity('h1'), { code: 'provider_unavailable', message: 'again' }, 'raw');
    const stored = await repo.insertCompleted(
      identity('h1'),
      makeExtractionResult(),
      ACCEPTED_DECISION,
      'raw',
    );
    expect(stored.created).toBe(true);
    expect((await repo.findCompleted(identity('h1')))?.invoice.status).toBe('accepted');
    const counts = await pool.query<{ status: string; n: number }>(
      'SELECT status, count(*)::int AS n FROM invoices GROUP BY status ORDER BY status',
    );
    expect(counts.rows).toEqual([
      { status: 'accepted', n: 1 },
      { status: 'failed', n: 2 },
    ]);
  });

  it('never reuses a failed row as a completed result', async () => {
    await repo.insertFailure(identity('h1'), { code: 'provider_unavailable', message: 'down' }, 'raw');
    expect(await repo.findCompleted(identity('h1'))).toBeNull();
  });

  it('finds by id and returns null for an unknown id', async () => {
    const stored = await repo.insertCompleted(
      identity('h1'),
      makeExtractionResult(),
      ACCEPTED_DECISION,
      'raw',
    );
    const found = await repo.findById(stored.invoice.id);
    expect(found?.invoice.id).toBe(stored.invoice.id);
    expect(found?.lineItems).toHaveLength(3);
    expect(await repo.findById('00000000-0000-4000-8000-000000000000')).toBeNull();
  });
});
