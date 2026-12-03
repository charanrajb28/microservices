import { Pool, PoolClient, PoolConfig } from 'pg';
import { StructuredLogger } from '@college-library/logger';

export function resolveDatabaseUrl(serviceEnvKey: string, dbName: string): string {
  const explicit = process.env[serviceEnvKey];
  if (explicit && explicit.trim().length > 0) {
    return explicit.trim();
  }

  const base = process.env.DATABASE_BASE_URL || process.env.DATABASE_URL;
  if (base && base.trim().length > 0) {
    try {
      const parsed = new URL(base.trim());
      parsed.pathname = `/${dbName}`;
      return parsed.toString();
    } catch {
      const cleanBase = base.trim().replace(/\/+$/, '');
      return `${cleanBase}/${dbName}`;
    }
  }

  return `postgresql://postgres:postgres@localhost:5432/${dbName}`;
}

export function buildPgPoolConfig(connectionString: string): PoolConfig {
  const useSsl =
    process.env.DB_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('aivencloud.com');

  let sanitizedConnectionString = connectionString;
  if (useSsl) {
    try {
      const parsed = new URL(connectionString);
      parsed.searchParams.delete('sslmode');
      parsed.searchParams.delete('uselibpqcompat');
      sanitizedConnectionString = parsed.toString();
    } catch {
      sanitizedConnectionString = connectionString
        .replace(/([?&])(sslmode|uselibpqcompat)=[^&]*/gi, '$1')
        .replace(/[?&]$/, '');
    }
  }

  return {
    connectionString: sanitizedConnectionString,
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
