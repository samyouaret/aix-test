import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';

export interface TestDatabase {
  container: StartedTestContainer;
  url: string;
  stop: () => Promise<void>;
}

/** Start a throwaway PostgreSQL 16 container and apply the project migrations. */
export async function startTestDatabase(): Promise<TestDatabase> {
  const container = await new GenericContainer('postgres:16-alpine')
    .withEnvironment({ POSTGRES_PASSWORD: 'postgres', POSTGRES_DB: 'invoices' })
    .withExposedPorts(5432)
    // The official image logs this twice: once for its temporary init server, once when the
    // real server is up. Wait for the second so migrations don't hit the short-lived one.
    .withWaitStrategy(Wait.forLogMessage('database system is ready to accept connections', 2))
    .start();

  const url = `postgres://postgres:postgres@${container.getHost()}:${container.getMappedPort(5432)}/invoices`;

  const pool = new Pool({ connectionString: url });
  try {
    await migrate(drizzle(pool), { migrationsFolder: join(process.cwd(), 'drizzle') });
  } finally {
    await pool.end();
  }

  return {
    container,
    url,
    stop: async () => {
      await container.stop();
    },
  };
}
