import { Pool } from 'pg';
import { StructuredLogger } from '@college-library/logger';

const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS theaters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  city VARCHAR(128) NOT NULL DEFAULT 'Bengaluru',
  address VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS screens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  theater_id UUID NOT NULL REFERENCES theaters(id) ON DELETE CASCADE,
  name VARCHAR(128) NOT NULL,
  screen_type VARCHAR(64) NOT NULL DEFAULT 'STANDARD',
  rows INTEGER NOT NULL DEFAULT 5,
  seats_per_row INTEGER NOT NULL DEFAULT 8,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (theater_id, name)
);

CREATE TABLE IF NOT EXISTS screen_seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  screen_id UUID NOT NULL REFERENCES screens(id) ON DELETE CASCADE,
  grid_row INTEGER NOT NULL DEFAULT 1,
  grid_col INTEGER NOT NULL DEFAULT 1,
  row_label VARCHAR(8) NOT NULL,
  seat_number INTEGER NOT NULL,
  seat_code VARCHAR(16) NOT NULL,
  tier VARCHAR(32) NOT NULL DEFAULT 'REGULAR',
  UNIQUE (screen_id, seat_code)
);

ALTER TABLE screen_seats ADD COLUMN IF NOT EXISTS grid_row INTEGER NOT NULL DEFAULT 1;
ALTER TABLE screen_seats ADD COLUMN IF NOT EXISTS grid_col INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS catalog_shows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  show_type VARCHAR(64) NOT NULL DEFAULT 'MOVIE',
  category VARCHAR(64) NOT NULL DEFAULT 'Action',
  language VARCHAR(64) NOT NULL DEFAULT 'English',
  duration_minutes INTEGER NOT NULL DEFAULT 120,
  description TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(64) NOT NULL DEFAULT 'CONCERT',
  show_type VARCHAR(64) NOT NULL DEFAULT 'MOVIE',
  language VARCHAR(64) NOT NULL DEFAULT 'English',
  duration_minutes INTEGER NOT NULL DEFAULT 120,
  catalog_show_id UUID REFERENCES catalog_shows(id) ON DELETE SET NULL,
  venue VARCHAR(255) NOT NULL,
  city VARCHAR(128) NOT NULL DEFAULT 'Bengaluru',
  theater_id UUID REFERENCES theaters(id) ON DELETE SET NULL,
  screen_id UUID REFERENCES screens(id) ON DELETE SET NULL,
  screen_name VARCHAR(128),
  show_time TIMESTAMPTZ NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 250.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status VARCHAR(32) NOT NULL DEFAULT 'ON_SALE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE shows ADD COLUMN IF NOT EXISTS theater_id UUID REFERENCES theaters(id) ON DELETE SET NULL;
ALTER TABLE shows ADD COLUMN IF NOT EXISTS screen_id UUID REFERENCES screens(id) ON DELETE SET NULL;
ALTER TABLE shows ADD COLUMN IF NOT EXISTS screen_name VARCHAR(128);
ALTER TABLE shows ADD COLUMN IF NOT EXISTS show_type VARCHAR(64) NOT NULL DEFAULT 'MOVIE';
ALTER TABLE shows ADD COLUMN IF NOT EXISTS language VARCHAR(64) NOT NULL DEFAULT 'English';
ALTER TABLE shows ADD COLUMN IF NOT EXISTS duration_minutes INTEGER NOT NULL DEFAULT 120;
ALTER TABLE shows ADD COLUMN IF NOT EXISTS catalog_show_id UUID REFERENCES catalog_shows(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  show_id UUID NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  grid_row INTEGER NOT NULL DEFAULT 1,
  grid_col INTEGER NOT NULL DEFAULT 1,
  row_label VARCHAR(8) NOT NULL,
  seat_number INTEGER NOT NULL,
  seat_code VARCHAR(16) NOT NULL,
  tier VARCHAR(32) NOT NULL DEFAULT 'REGULAR',
  price NUMERIC(10, 2),
  status VARCHAR(32) NOT NULL DEFAULT 'AVAILABLE',
  locked_by UUID,
  locked_until TIMESTAMPTZ,
  booked_by UUID,
  UNIQUE (show_id, seat_code)
);

ALTER TABLE seats ADD COLUMN IF NOT EXISTS tier VARCHAR(32) NOT NULL DEFAULT 'REGULAR';
ALTER TABLE seats ADD COLUMN IF NOT EXISTS grid_row INTEGER NOT NULL DEFAULT 1;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS grid_col INTEGER NOT NULL DEFAULT 1;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2);

CREATE TABLE IF NOT EXISTS processed_events (
  event_id UUID PRIMARY KEY,
  topic VARCHAR(128) NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shows_time ON shows(show_time);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shows_screen_time ON shows(screen_id, show_time) WHERE screen_id IS NOT NULL;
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

  // Seed default theater & screens if empty
  const theaterCountRes = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM theaters');
  if (Number(theaterCountRes.rows[0]?.count || 0) === 0) {
    const tRes = await pool.query<{ id: string }>(
      `INSERT INTO theaters (name, city, address)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ['ShowBook Multiplex IMAX', 'Bengaluru', 'MG Road, Bengaluru']
    );
    const theaterId = tRes.rows[0].id;
    const screens = [
      { name: 'Screen 1 - IMAX', type: 'IMAX', rows: 5, cols: 8 },
      { name: 'Screen 2 - Dolby Atmos', type: 'DOLBY_ATMOS', rows: 4, cols: 8 },
    ];
    for (const sc of screens) {
      const scRes = await pool.query<{ id: string }>(
        `INSERT INTO screens (theater_id, name, screen_type, rows, seats_per_row)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [theaterId, sc.name, sc.type, sc.rows, sc.cols]
      );
      const screenId = scRes.rows[0].id;
      for (let r = 0; r < sc.rows; r++) {
        const rowLabel = String.fromCharCode(65 + r);
        const tier = r === sc.rows - 1 ? 'RECLINER' : r >= Math.floor(sc.rows / 2) ? 'PREMIUM' : 'REGULAR';
        for (let c = 1; c <= sc.cols; c++) {
          await pool.query(
            `INSERT INTO screen_seats (screen_id, grid_row, grid_col, row_label, seat_number, seat_code, tier)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [screenId, r + 1, c, rowLabel, c, `${rowLabel}${c}`, tier]
          );
        }
      }
    }
    logger.info('Seeded default theater, screens, and screen seat templates');
  }

  logger.info('Event Service database migrations completed');
}
