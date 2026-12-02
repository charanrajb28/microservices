import { Pool } from 'pg';
import { StructuredLogger } from '@college-library/logger';

const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  user_email VARCHAR(255),
  book_id UUID NOT NULL,
  book_title VARCHAR(500),
  copy_id UUID,
  queue_position INTEGER NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
  ready_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_reservation
  ON reservations(user_id, book_id)
  WHERE status IN ('QUEUED', 'READY');

CREATE INDEX IF NOT EXISTS idx_reservations_book_queue
  ON reservations(book_id, status, created_at);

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

CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_events(status, created_at);
`;

export async function runMigrations(pool: Pool, logger: StructuredLogger): Promise<void> {
  await pool.query(MIGRATION_SQL);
  logger.info('Reservation Service database migrations completed');
}
