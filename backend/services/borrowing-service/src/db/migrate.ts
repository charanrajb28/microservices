import { Pool } from 'pg';
import { StructuredLogger } from '@college-library/logger';
import { UserRole } from '@college-library/shared-types';

const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS borrowing_policies (
  role VARCHAR(32) PRIMARY KEY,
  max_books INTEGER NOT NULL,
  loan_days INTEGER NOT NULL,
  max_renewals INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS borrowing_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  user_email VARCHAR(255),
  user_name VARCHAR(255),
  user_department VARCHAR(128),
  book_id UUID NOT NULL,
  book_title VARCHAR(500),
  copy_id UUID NOT NULL,
  accession_number VARCHAR(64) NOT NULL,
  issued_by UUID NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date TIMESTAMPTZ NOT NULL,
  returned_at TIMESTAMPTZ,
  renewal_count INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_active_copy_borrowing
  ON borrowing_records(copy_id)
  WHERE status IN ('ACTIVE', 'OVERDUE');

CREATE INDEX IF NOT EXISTS idx_borrowing_user ON borrowing_records(user_id, status);
CREATE INDEX IF NOT EXISTS idx_borrowing_accession ON borrowing_records(accession_number);
CREATE INDEX IF NOT EXISTS idx_borrowing_due_date ON borrowing_records(due_date) WHERE status = 'ACTIVE';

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

CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_events(status, created_at);
`;

export async function runMigrations(pool: Pool, logger: StructuredLogger): Promise<void> {
  await pool.query(MIGRATION_SQL);

  const defaults = [
    { role: UserRole.STUDENT, maxBooks: 5, loanDays: 14, maxRenewals: 2 },
    { role: UserRole.FACULTY, maxBooks: 10, loanDays: 30, maxRenewals: 3 },
    { role: UserRole.LIBRARIAN, maxBooks: 10, loanDays: 30, maxRenewals: 3 },
    { role: UserRole.ADMIN, maxBooks: 10, loanDays: 30, maxRenewals: 3 },
  ];

  for (const p of defaults) {
    await pool.query(
      `INSERT INTO borrowing_policies (role, max_books, loan_days, max_renewals)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (role) DO NOTHING`,
      [p.role, p.maxBooks, p.loanDays, p.maxRenewals]
    );
  }

  logger.info('Borrowing Service database migrations completed');
}
