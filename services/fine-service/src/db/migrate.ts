import { Pool } from 'pg';
import { StructuredLogger } from '@college-library/logger';

const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS fine_policies (
  id SERIAL PRIMARY KEY,
  name VARCHAR(128) UNIQUE NOT NULL,
  daily_rate NUMERIC(10, 2) NOT NULL DEFAULT 5.00,
  grace_days INTEGER NOT NULL DEFAULT 0,
  max_fine_cap NUMERIC(10, 2) NOT NULL DEFAULT 500.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  borrowing_id UUID UNIQUE NOT NULL,
  user_id UUID NOT NULL,
  user_email VARCHAR(255),
  book_title VARCHAR(500),
  accession_number VARCHAR(64),
  overdue_days INTEGER NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  waived_by UUID,
  waive_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fine_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fine_id UUID NOT NULL REFERENCES fines(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  method VARCHAR(32) NOT NULL,
  transaction_ref VARCHAR(128),
  recorded_by UUID,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outbox_events (
  id UUID PRIMARY KEY,
  topic VARCHAR(128) NOT NULL,
  event_type VARCHAR(128) NOT NULL,
  aggregate_key VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL,
  correlation_id VARCHAR(128),
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS processed_events (
  event_id UUID PRIMARY KEY,
  topic VARCHAR(128) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fines_user ON fines(user_id, status);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_events(status, created_at);
`;

export async function runMigrations(pool: Pool, logger: StructuredLogger): Promise<void> {
  await pool.query(MIGRATION_SQL);

  await pool.query(
    `INSERT INTO fine_policies (name, daily_rate, grace_days, max_fine_cap, currency, is_active)
     VALUES ('default', 5.00, 0, 500.00, 'INR', TRUE)
     ON CONFLICT (name) DO NOTHING`
  );

  logger.info('Fine Service database migrations completed');
}
