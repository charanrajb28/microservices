import { Pool, PoolClient, PoolConfig } from 'pg';
import { StructuredLogger } from '@college-library/logger';

export function buildPgPoolConfig(connectionString: string): PoolConfig {
  const useSsl =
    process.env.DB_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('aivencloud.com');

  return {
    connectionString,
    max: Number(process.env.DB_POOL_MAX || 15),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  };
}

export function createPgPool(connectionString: string, logger: StructuredLogger): Pool {
  const pool = new Pool(buildPgPoolConfig(connectionString));

  pool.on('error', (err) => {
    logger.error('Unexpected PostgreSQL pool error', {
      errorMessage: err.message,
    });
  });

  return pool;
}

export async function withTransaction<T>(
  pool: Pool,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function checkPgHealth(pool: Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
