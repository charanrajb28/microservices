import { Pool } from 'pg';
import { StructuredLogger } from '@college-library/logger';

const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS shows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(64) NOT NULL DEFAULT 'CONCERT',
  venue VARCHAR(255) NOT NULL,
  city VARCHAR(128) NOT NULL DEFAULT 'Bengaluru',
  show_time TIMESTAMPTZ NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 250.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(32) NOT NULL DEFAULT 'ON_SALE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  show_id UUID NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  row_label VARCHAR(8) NOT NULL,
  seat_number INTEGER NOT NULL,
  seat_code VARCHAR(16) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
  locked_by UUID,
  locked_until TIMESTAMPTZ,
  booked_by UUID,
  UNIQUE (show_id, seat_code)
);

CREATE TABLE IF NOT EXISTS processed_events (
  event_id UUID PRIMARY KEY,
  topic VARCHAR(128) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shows_time ON shows(show_time);
CREATE INDEX IF NOT EXISTS idx_seats_show ON seats(show_id, status);
`;

export async function runMigrations(pool: Pool, logger: StructuredLogger): Promise<void> {
  await pool.query(MIGRATION_SQL);

  // Seed initial shows if empty
  const countRes = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM shows');
  if (Number(countRes.rows[0]?.count || 0) === 0) {
    const sampleShows = [
      {
        title: 'Distributed Systems Live Summit',
        description: 'Keynotes on high-throughput Kafka pipelines, Valkey caching, and resilient sagas.',
        category: 'TECH',
        venue: 'Grand Auditorium, Hall A',
        city: 'Bengaluru',
        hoursFromNow: 48,
        price: 499.0,
      },
      {
        title: 'Midnight Indie Synth Concert',
        description: 'Live electronic and indie showcase with full spatial audio.',
        category: 'CONCERT',
        venue: 'Open Air Arena',
        city: 'Bengaluru',
        hoursFromNow: 72,
        price: 799.0,
      },
    ];

    for (const s of sampleShows) {
      const showRes = await pool.query<{ id: string }>(
        `INSERT INTO shows (title, description, category, venue, city, show_time, price)
         VALUES ($1, $2, $3, $4, $5, NOW() + ($6 || ' hours')::interval, $7)
         RETURNING id`,
        [s.title, s.description, s.category, s.venue, s.city, String(s.hoursFromNow), s.price]
      );
      const showId = showRes.rows[0].id;
      const rows = ['A', 'B', 'C', 'D'];
      for (const rowLabel of rows) {
        for (let num = 1; num <= 8; num++) {
          await pool.query(
            `INSERT INTO seats (show_id, row_label, seat_number, seat_code)
             VALUES ($1, $2, $3, $4)`,
            [showId, rowLabel, num, `${rowLabel}${num}`]
          );
        }
      }
    }
    logger.info('Seeded sample shows and seats');
  }

  logger.info('Event Service database migrations completed');
}
