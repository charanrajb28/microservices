import { Pool } from 'pg';
import { StructuredLogger } from '@college-library/logger';

const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) UNIQUE NOT NULL,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(128) UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(500) NOT NULL,
  isbn VARCHAR(32) UNIQUE NOT NULL,
  publisher VARCHAR(255),
  published_year INTEGER,
  edition VARCHAR(64),
  description TEXT,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS book_authors (
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, author_id)
);

CREATE SEQUENCE IF NOT EXISTS accession_seq START 1001;

CREATE TABLE IF NOT EXISTS physical_copies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  accession_number VARCHAR(64) UNIQUE NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
  location VARCHAR(128) NOT NULL DEFAULT 'Main Stacks',
  condition_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

CREATE INDEX IF NOT EXISTS idx_books_title ON books USING gin (to_tsvector('english', title));
CREATE INDEX IF NOT EXISTS idx_books_isbn ON books(isbn);
CREATE INDEX IF NOT EXISTS idx_copies_book_id ON physical_copies(book_id);
CREATE INDEX IF NOT EXISTS idx_copies_status ON physical_copies(status);
CREATE INDEX IF NOT EXISTS idx_copies_accession ON physical_copies(accession_number);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox_events(status, created_at);
`;

export async function runMigrations(pool: Pool, logger: StructuredLogger): Promise<void> {
  await pool.query(MIGRATION_SQL);

  const defaultCategories = [
    'Computer Science',
    'Mathematics',
    'Physics',
    'Electronics & Communication',
    'Mechanical Engineering',
    'Literature & Humanities',
    'Reference & Encyclopedias',
  ];

  for (const name of defaultCategories) {
    await pool.query(
      `INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
      [name]
    );
  }

  logger.info('Book Service database migrations completed');
}
