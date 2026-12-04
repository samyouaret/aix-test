import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { FakeProvider } from '../../src/ai/provider/fake.provider';
import { AI_PROVIDER } from '../../src/ai/provider/provider';
import { configureApp } from '../../src/config/app.setup';
import { ProviderError } from '../../src/invoices/domain/errors';
import { makeRawExtraction } from '../helpers/fixtures';
import { startTestDatabase, type TestDatabase } from '../helpers/postgres';

jest.setTimeout(180000);

describe('Invoices API (e2e)', () => {
  let db: TestDatabase;
  let app: INestApplication;
  let pool: Pool;

  beforeAll(async () => {
    db = await startTestDatabase();
    process.env.DATABASE_URL = db.url;

    const fake = new FakeProvider((req) => {
      if (req.input.includes('PROVIDER_DOWN')) {
        throw new ProviderError('provider is down', 'provider_unavailable', true);
      }
      if (req.input.includes('MALFORMED')) {
        return 'not json';
      }
      if (req.input.includes('REJECT_ARITH')) {
        return JSON.stringify(makeRawExtraction({ total: '9999.00' }));
      }
      return JSON.stringify(makeRawExtraction());
    });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AI_PROVIDER)
      .useValue(fake)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    pool = new Pool({ connectionString: db.url });
  });

  afterAll(async () => {
    if (pool) await pool.end();
    if (app) await app.close();
    if (db) await db.stop();
    delete process.env.DATABASE_URL;
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE TABLE invoice_line_items, invoices');
  });

  it('processes an invoice and returns an accepted result', async () => {
    const res = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'INVOICE A' })
      .expect(201);
    expect(res.body.idempotent).toBe(false);
    expect(res.body.invoice.status).toBe('accepted');
    expect(res.body.invoice.currency).toBe('SAR');
    expect(res.body.invoice.total).toBe('1842.30');
    expect(res.body.invoice.lineItems).toHaveLength(3);
    expect(res.body.invoice.inputHash).toHaveLength(64);
  });

  it('is idempotent for an identical submission', async () => {
    const first = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'INVOICE A' })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'INVOICE A' })
      .expect(201);
    expect(second.body.idempotent).toBe(true);
    expect(second.body.invoice.id).toBe(first.body.invoice.id);
  });

  it('returns a business rejection as a normal result', async () => {
    const res = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'REJECT_ARITH' })
      .expect(201);
    expect(res.body.invoice.status).toBe('rejected');
    expect(res.body.invoice.rejectionCause).toBe('arithmetic_mismatch');
  });

  it('returns 422 for a malformed extraction', async () => {
    const res = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'MALFORMED' })
      .expect(422);
    expect(res.body.error.category).toBe('extraction');
    expect(res.body.error.code).toBe('malformed_json');
  });

  it('returns 502 for a provider failure and records it', async () => {
    const res = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'PROVIDER_DOWN' })
      .expect(502);
    expect(res.body.error.code).toBe('provider_unavailable');
    expect(res.body.error.retryable).toBe(true);
    const rows = await pool.query<{ status: string }>('SELECT status FROM invoices');
    expect(rows.rows.every((r) => r.status === 'failed')).toBe(true);
  });

  it('serves the generated OpenAPI document', async () => {
    const res = await request(app.getHttpServer()).get('/openapi.json').expect(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining(['/invoices', '/invoices/{id}']),
    );
    expect(res.body.components.schemas).toHaveProperty('InvoiceResultDto');
    expect(res.body.components.schemas.CreateInvoiceDto.properties.text.example).toContain(
      'Example Stationery Co.',
    );
  });

  it('returns 400 for an invalid payload', async () => {
    const res = await request(app.getHttpServer()).post('/invoices').send({}).expect(400);
    expect(res.body.error.code).toBe('invalid_request');
  });

  it('gets an invoice by id and 404s for unknown or malformed ids', async () => {
    const created = await request(app.getHttpServer())
      .post('/invoices')
      .send({ text: 'INVOICE A' })
      .expect(201);
    const id = created.body.invoice.id;

    const got = await request(app.getHttpServer()).get(`/invoices/${id}`).expect(200);
    expect(got.body.id).toBe(id);

    await request(app.getHttpServer())
      .get('/invoices/00000000-0000-4000-8000-000000000000')
      .expect(404);
    await request(app.getHttpServer()).get('/invoices/not-a-uuid').expect(404);
  });
});
