import { Pool } from 'pg';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  ValkeyClientWrapper,
  withTransaction,
} from '@college-library/common-utils';
import { SeatStatus, ShowStatus } from '@college-library/shared-types';
import { config } from '../config';

export interface ScreenDto {
  id: string;
  theaterId: string;
  name: string;
  screenType: string;
  rows: number;
  seatsPerRow: number;
  totalSeats: number;
}

export interface TheaterDto {
  id: string;
  name: string;
  city: string;
  address: string | null;
  screens: ScreenDto[];
}

export interface CatalogShowDto {
  id: string;
  title: string;
  showType: string;
  category: string;
  language: string;
  durationMinutes: number;
  description: string | null;
  status: string;
  createdAt: string;
}

export interface ShowDto {
  id: string;
  title: string;
  description: string | null;
  category: string;
  showType: string;
  language: string;
  durationMinutes: number;
  catalogShowId: string | null;
  venue: string;
  city: string;
  theaterId: string | null;
  screenId: string | null;
  screenName: string | null;
  showTime: string;
  price: number;
  currency: string;
  status: string;
  totalSeats: number;
  availableSeats: number;
}

export interface SeatDto {
  id: string;
  showId: string;
  gridRow: number;
  gridCol: number;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier: string;
  price: number;
  status: SeatStatus;
  lockedBy: string | null;
  lockedUntil: string | null;
}

export class EventService {
  constructor(
    private readonly pool: Pool,
    private readonly valkey: ValkeyClientWrapper
  ) {}

  private lockKey(showId: string, seatId: string): string {
    return `lock:show:${showId}:seat:${seatId}`;
  }

  async listShows(query?: string, category?: string): Promise<ShowDto[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (query) {
      conditions.push(`(s.title ILIKE $${idx} OR s.venue ILIKE $${idx} OR s.city ILIKE $${idx})`);
      params.push(`%${query}%`);
      idx++;
    }
    if (category) {
      conditions.push(`s.category = $${idx}`);
      params.push(category.toUpperCase());
      idx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.pool.query<{
      id: string;
      title: string;
      description: string | null;
      category: string;
      show_type: string;
      language: string;
      duration_minutes: number;
      catalog_show_id: string | null;
      venue: string;
      city: string;
      theater_id: string | null;
      screen_id: string | null;
      screen_name: string | null;
      show_time: string;
      price: string;
      currency: string;
      status: string;
      total_seats: string;
      available_seats: string;
    }>(
      `SELECT s.id, s.title, s.description, s.category,
              COALESCE(s.show_type, 'MOVIE') AS show_type,
              COALESCE(s.language, 'English') AS language,
              COALESCE(s.duration_minutes, 120) AS duration_minutes,
              s.catalog_show_id,
              s.venue, s.city,
              s.theater_id, s.screen_id, s.screen_name,
              s.show_time, s.price::text, s.currency, s.status,
              COUNT(st.id)::text AS total_seats,
              COUNT(st.id) FILTER (
                WHERE st.status = 'AVAILABLE'
                   OR (st.status = 'LOCKED' AND st.locked_until < NOW())
              )::text AS available_seats
       FROM shows s
       LEFT JOIN seats st ON st.show_id = s.id
       ${whereClause}
       GROUP BY s.id
       ORDER BY s.show_time ASC`,
      params
    );

    return res.rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      category: r.category,
      showType: r.show_type,
      language: r.language,
      durationMinutes: Number(r.duration_minutes),
      catalogShowId: r.catalog_show_id,
      venue: r.venue,
      city: r.city,
      theaterId: r.theater_id,
      screenId: r.screen_id,
      screenName: r.screen_name,
      showTime: r.show_time,
      price: Number(r.price),
      currency: r.currency,
      status: r.status,
      totalSeats: Number(r.total_seats),
      availableSeats: Number(r.available_seats),
    }));
  }

  async listCatalogShows(status?: string): Promise<CatalogShowDto[]> {
    const params: unknown[] = [];
    const where = status ? 'WHERE status = $1' : '';
    if (status) params.push(status.toUpperCase());

    const res = await this.pool.query<{
      id: string;
      title: string;
      show_type: string;
      category: string;
      language: string;
      duration_minutes: number;
      description: string | null;
      status: string;
      created_at: string;
    }>(
      `SELECT id, title, show_type, category, language, duration_minutes, description, status, created_at
       FROM catalog_shows
       ${where}
       ORDER BY created_at DESC`,
      params
    );

    return res.rows.map((r) => ({
      id: r.id,
      title: r.title,
      showType: r.show_type,
      category: r.category,
      language: r.language,
      durationMinutes: Number(r.duration_minutes),
      description: r.description,
      status: r.status,
      createdAt: r.created_at,
    }));
  }

  async createCatalogShow(input: {
    title: string;
    showType?: string;
    category?: string;
    language?: string;
    durationMinutes?: number;
    description?: string;
  }): Promise<CatalogShowDto> {
    const res = await this.pool.query<{
      id: string;
      title: string;
      show_type: string;
      category: string;
      language: string;
      duration_minutes: number;
      description: string | null;
      status: string;
      created_at: string;
    }>(
      `INSERT INTO catalog_shows (title, show_type, category, language, duration_minutes, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'AVAILABLE')
       RETURNING id, title, show_type, category, language, duration_minutes, description, status, created_at`,
      [
        input.title.trim(),
        (input.showType || 'MOVIE').trim().toUpperCase(),
        (input.category || 'Action').trim(),
        (input.language || 'English').trim(),
        input.durationMinutes ?? 120,
        input.description?.trim() || null,
      ]
    );
    const r = res.rows[0];
    return {
      id: r.id,
      title: r.title,
      showType: r.show_type,
      category: r.category,
      language: r.language,
      durationMinutes: Number(r.duration_minutes),
      description: r.description,
      status: r.status,
      createdAt: r.created_at,
    };
  }

  async updateCatalogStatus(catalogId: string, status: 'AVAILABLE' | 'ARCHIVED'): Promise<CatalogShowDto> {
    const res = await this.pool.query<{
      id: string;
      title: string;
      show_type: string;
      category: string;
      language: string;
      duration_minutes: number;
      description: string | null;
      status: string;
      created_at: string;
    }>(
      `UPDATE catalog_shows SET status = $1 WHERE id = $2
       RETURNING id, title, show_type, category, language, duration_minutes, description, status, created_at`,
      [status, catalogId]
    );
    if (res.rows.length === 0) {
      throw new NotFoundError('Catalog show not found');
    }
    const r = res.rows[0];
    return {
      id: r.id,
      title: r.title,
      showType: r.show_type,
      category: r.category,
      language: r.language,
      durationMinutes: Number(r.duration_minutes),
      description: r.description,
      status: r.status,
      createdAt: r.created_at,
    };
  }

  async createWeeklySlots(
    theaterId: string,
    input: {
      catalogShowId: string;
      screenId: string;
      startDate: string;
      days?: number;
      timeSlots: string[];
      classPrices: Record<string, number>;
      currency?: string;
    }
  ) {
    const daysCount = Math.min(7, Math.max(1, input.days ?? 7));
    const uniqueTimes = [...new Set(input.timeSlots)];
    const prices = Object.values(input.classPrices).filter((p) => Number.isFinite(p) && p > 0);
    if (prices.length === 0) {
      throw new ValidationError('At least one positive class price is required');
    }
    const basePrice = Math.min(...prices);

    return withTransaction(this.pool, async (client) => {
      const catalogRes = await client.query<{
        id: string;
        title: string;
        show_type: string;
        category: string;
        language: string;
        duration_minutes: number;
        description: string | null;
        status: string;
      }>('SELECT * FROM catalog_shows WHERE id = $1', [input.catalogShowId]);

      if (catalogRes.rows.length === 0) {
        throw new NotFoundError('Catalog show not found');
      }
      const catalog = catalogRes.rows[0];
      if (catalog.status !== 'AVAILABLE') {
        throw new ValidationError('Selected catalog show is not marked AVAILABLE');
      }

      const scRes = await client.query<{
        screen_id: string;
        screen_name: string;
        theater_id: string;
        theater_name: string;
        theater_city: string;
      }>(
        `SELECT sc.id AS screen_id, sc.name AS screen_name,
                t.id AS theater_id, t.name AS theater_name, t.city AS theater_city
         FROM screens sc
         JOIN theaters t ON t.id = sc.theater_id
         WHERE sc.id = $1 AND t.id = $2`,
        [input.screenId, theaterId]
      );
      if (scRes.rows.length === 0) {
        throw new NotFoundError('Screen not found in this theater');
      }
      const info = scRes.rows[0];

      const tmplRes = await client.query<{
        grid_row: number;
        grid_col: number;
        row_label: string;
        seat_number: number;
        seat_code: string;
        tier: string;
      }>(
        `SELECT COALESCE(grid_row, 1) AS grid_row, COALESCE(grid_col, seat_number) AS grid_col,
                row_label, seat_number, seat_code, tier
         FROM screen_seats
         WHERE screen_id = $1
         ORDER BY row_label ASC, grid_col ASC, seat_number ASC`,
        [input.screenId]
      );
      if (tmplRes.rows.length === 0) {
        throw new ValidationError('Selected screen has no configured seats');
      }

      const [year, month, day] = input.startDate.split('-').map(Number);
      const slotTimestamps: string[] = [];
      for (let d = 0; d < daysCount; d++) {
        // Compute calendar date for day + d without UTC midnight shift
        const baseDate = new Date(Date.UTC(year, month - 1, day + d));
        const yyyy = baseDate.getUTCFullYear();
        const mmStr = String(baseDate.getUTCMonth() + 1).padStart(2, '0');
        const ddStr = String(baseDate.getUTCDate()).padStart(2, '0');
        for (const timeStr of uniqueTimes) {
          const [hh, mm] = timeStr.split(':').map(Number);
          const hhStr = String(hh).padStart(2, '0');
          const minStr = String(mm).padStart(2, '0');
          // Interpret scheduled slot times in Indian Standard Time (IST, +05:30)
          const slotDate = new Date(`${yyyy}-${mmStr}-${ddStr}T${hhStr}:${minStr}:00+05:30`);
          slotTimestamps.push(slotDate.toISOString());
        }
      }

      // Prevent duplicate/conflicting slots on the same screen at the same date & time
      const dupRes = await client.query<{ title: string; show_time: string }>(
        `SELECT title, show_time
         FROM shows
         WHERE screen_id = $1 AND show_time = ANY($2::timestamptz[])
         LIMIT 1`,
        [info.screen_id, slotTimestamps]
      );
      if (dupRes.rows.length > 0) {
        throw new ConflictError(
          `Screen "${info.screen_name}" already has "${dupRes.rows[0].title}" scheduled at ${new Date(
            dupRes.rows[0].show_time
          ).toLocaleString()}`
        );
      }

      // 1. Batch-insert all show slots in a single query
      const insertedShowsRes = await client.query<{ id: string; show_time: string }>(
        `INSERT INTO shows (
           title, description, category, show_type, language, duration_minutes,
           catalog_show_id, venue, city, theater_id, screen_id, screen_name,
           show_time, price, currency, status
         )
         SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, t, $13, $14, 'ON_SALE'
         FROM UNNEST($15::timestamptz[]) AS t
         RETURNING id, show_time`,
        [
          catalog.title,
          catalog.description,
          catalog.show_type,
          catalog.show_type,
          catalog.language,
          catalog.duration_minutes,
          catalog.id,
          info.theater_name,
          info.theater_city,
          info.theater_id,
          info.screen_id,
          info.screen_name,
          basePrice,
          input.currency || 'INR',
          slotTimestamps,
        ]
      );

      // 2. Batch-insert all seats for all created slots in a single query
      const seatShowIds: string[] = [];
      const seatGridRows: number[] = [];
      const seatGridCols: number[] = [];
      const seatRowLabels: string[] = [];
      const seatNumbers: number[] = [];
      const seatCodes: string[] = [];
      const seatTiers: string[] = [];
      const seatPrices: number[] = [];

      for (const showRow of insertedShowsRes.rows) {
        for (const ts of tmplRes.rows) {
          seatShowIds.push(showRow.id);
          seatGridRows.push(ts.grid_row);
          seatGridCols.push(ts.grid_col);
          seatRowLabels.push(ts.row_label);
          seatNumbers.push(ts.seat_number);
          seatCodes.push(ts.seat_code);
          seatTiers.push(ts.tier);
          seatPrices.push(input.classPrices[ts.tier] ?? basePrice);
        }
      }

      if (seatShowIds.length > 0) {
        await client.query(
          `INSERT INTO seats (show_id, grid_row, grid_col, row_label, seat_number, seat_code, tier, price)
           SELECT * FROM UNNEST($1::uuid[], $2::int[], $3::int[], $4::text[], $5::int[], $6::text[], $7::text[], $8::numeric[])`,
          [
            seatShowIds,
            seatGridRows,
            seatGridCols,
            seatRowLabels,
            seatNumbers,
            seatCodes,
            seatTiers,
            seatPrices,
          ]
        );
      }

      const createdSlots = insertedShowsRes.rows.map((r) => ({
        id: r.id,
        showTime: r.show_time,
      }));

      return {
        createdCount: createdSlots.length,
        slots: createdSlots,
      };
    });
  }

  async listTheaters(): Promise<TheaterDto[]> {
    const theatersRes = await this.pool.query<{
      id: string;
      name: string;
      city: string;
      address: string | null;
    }>(`SELECT id, name, city, address FROM theaters ORDER BY city ASC, name ASC`);

    const screensRes = await this.pool.query<{
      id: string;
      theater_id: string;
      name: string;
      screen_type: string;
      rows: number;
      seats_per_row: number;
      total_seats: string;
    }>(
      `SELECT sc.id, sc.theater_id, sc.name, sc.screen_type, sc.rows, sc.seats_per_row,
              COUNT(ss.id)::text AS total_seats
       FROM screens sc
       LEFT JOIN screen_seats ss ON ss.screen_id = sc.id
       GROUP BY sc.id
       ORDER BY sc.name ASC`
    );

    const screenMap = new Map<string, ScreenDto[]>();
    for (const sc of screensRes.rows) {
      const list = screenMap.get(sc.theater_id) || [];
      list.push({
        id: sc.id,
        theaterId: sc.theater_id,
        name: sc.name,
        screenType: sc.screen_type,
        rows: sc.rows,
        seatsPerRow: sc.seats_per_row,
        totalSeats: Number(sc.total_seats) || sc.rows * sc.seats_per_row,
      });
      screenMap.set(sc.theater_id, list);
    }

    return theatersRes.rows.map((t) => ({
      id: t.id,
      name: t.name,
      city: t.city,
      address: t.address,
      screens: screenMap.get(t.id) || [],
    }));
  }

  async getTheaterById(theaterId: string): Promise<TheaterDto> {
    const theaters = await this.listTheaters();
    const theater = theaters.find((t) => t.id === theaterId);
    if (!theater) {
      throw new NotFoundError('Theater not found');
    }
    return theater;
  }

  async createTheater(input: {
    name: string;
    city: string;
    address?: string;
  }): Promise<TheaterDto> {
    const res = await this.pool.query<{
      id: string;
      name: string;
      city: string;
      address: string | null;
    }>(
      `INSERT INTO theaters (name, city, address)
       VALUES ($1, $2, $3)
       RETURNING id, name, city, address`,
      [input.name.trim(), input.city.trim(), input.address?.trim() || null]
    );
    const t = res.rows[0];
    return {
      id: t.id,
      name: t.name,
      city: t.city,
      address: t.address,
      screens: [],
    };
  }

  async createScreen(
    theaterId: string,
    input: {
      name: string;
      screenType?: string;
      rows?: number;
      seatsPerRow?: number;
      seats?: Array<{
        gridRow?: number;
        gridCol?: number;
        rowLabel: string;
        seatNumber: number;
        seatCode: string;
        tier: string;
      }>;
    }
  ): Promise<ScreenDto> {
    const rowCount = Math.min(12, Math.max(1, input.rows ?? 5));
    const cols = Math.min(20, Math.max(2, input.seatsPerRow ?? 8));

    return withTransaction(this.pool, async (client) => {
      const theaterCheck = await client.query('SELECT id FROM theaters WHERE id = $1', [theaterId]);
      if (theaterCheck.rows.length === 0) {
        throw new NotFoundError('Theater not found');
      }

      const existingScreen = await client.query(
        'SELECT id FROM screens WHERE theater_id = $1 AND LOWER(name) = LOWER($2)',
        [theaterId, input.name.trim()]
      );
      if (existingScreen.rows.length > 0) {
        throw new ConflictError(`Screen "${input.name.trim()}" already exists in this theater`);
      }

      const res = await client.query<{
        id: string;
        theater_id: string;
        name: string;
        screen_type: string;
        rows: number;
        seats_per_row: number;
      }>(
        `INSERT INTO screens (theater_id, name, screen_type, rows, seats_per_row)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, theater_id, name, screen_type, rows, seats_per_row`,
        [theaterId, input.name.trim(), (input.screenType || 'STANDARD').trim(), rowCount, cols]
      );
      const sc = res.rows[0];

      let insertedCount = 0;
      const seatsToInsert =
        input.seats && input.seats.length > 0
          ? input.seats.map((s) => ({
              gridRow: s.gridRow ?? (s.rowLabel.trim().toUpperCase().charCodeAt(0) - 64),
              gridCol: s.gridCol ?? s.seatNumber,
              rowLabel: s.rowLabel.trim(),
              seatNumber: s.seatNumber,
              seatCode: s.seatCode.trim(),
              tier: s.tier.trim(),
            }))
          : Array.from({ length: rowCount }, (_, r) => {
              const rowLabel = String.fromCharCode(65 + r);
              const tier =
                r === rowCount - 1
                  ? 'RECLINER'
                  : r >= Math.floor(rowCount / 2)
                  ? 'PREMIUM'
                  : 'REGULAR';
              return Array.from({ length: cols }, (_, cIdx) => {
                const c = cIdx + 1;
                return {
                  gridRow: r + 1,
                  gridCol: c,
                  rowLabel,
                  seatNumber: c,
                  seatCode: `${rowLabel}${c}`,
                  tier,
                };
              });
            }).flat();

      if (seatsToInsert.length > 0) {
        await client.query(
          `INSERT INTO screen_seats (screen_id, grid_row, grid_col, row_label, seat_number, seat_code, tier)
           SELECT $1, * FROM UNNEST($2::int[], $3::int[], $4::text[], $5::int[], $6::text[], $7::text[])`,
          [
            sc.id,
            seatsToInsert.map((s) => s.gridRow),
            seatsToInsert.map((s) => s.gridCol),
            seatsToInsert.map((s) => s.rowLabel),
            seatsToInsert.map((s) => s.seatNumber),
            seatsToInsert.map((s) => s.seatCode),
            seatsToInsert.map((s) => s.tier),
          ]
        );
        insertedCount = seatsToInsert.length;
      }

      return {
        id: sc.id,
        theaterId: sc.theater_id,
        name: sc.name,
        screenType: sc.screen_type,
        rows: sc.rows,
        seatsPerRow: sc.seats_per_row,
        totalSeats: insertedCount,
      };
    });
  }

  async getScreenWithSeats(theaterId: string, screenId: string) {
    const scRes = await this.pool.query<{
      id: string;
      theater_id: string;
      name: string;
      screen_type: string;
      rows: number;
      seats_per_row: number;
    }>(
      `SELECT id, theater_id, name, screen_type, rows, seats_per_row
       FROM screens
       WHERE id = $1 AND theater_id = $2`,
      [screenId, theaterId]
    );
    if (scRes.rows.length === 0) {
      throw new NotFoundError('Screen not found');
    }
    const sc = scRes.rows[0];

    const seatsRes = await this.pool.query<{
      grid_row: number;
      grid_col: number;
      row_label: string;
      seat_number: number;
      seat_code: string;
      tier: string;
    }>(
      `SELECT COALESCE(grid_row, 1) AS grid_row,
              COALESCE(grid_col, seat_number) AS grid_col,
              row_label, seat_number, seat_code, tier
       FROM screen_seats
       WHERE screen_id = $1
       ORDER BY row_label ASC, grid_col ASC, seat_number ASC`,
      [screenId]
    );

    return {
      screen: {
        id: sc.id,
        theaterId: sc.theater_id,
        name: sc.name,
        screenType: sc.screen_type,
        rows: sc.rows,
        seatsPerRow: sc.seats_per_row,
        totalSeats: seatsRes.rows.length,
      },
      seats: seatsRes.rows.map((s) => ({
        gridRow: Number(s.grid_row),
        gridCol: Number(s.grid_col),
        rowLabel: s.row_label,
        seatNumber: s.seat_number,
        seatCode: s.seat_code,
        tier: s.tier,
      })),
    };
  }

  async updateScreen(
    theaterId: string,
    screenId: string,
    input: {
      name: string;
      screenType?: string;
      rows?: number;
      seatsPerRow?: number;
      seats?: Array<{
        gridRow?: number;
        gridCol?: number;
        rowLabel: string;
        seatNumber: number;
        seatCode: string;
        tier: string;
      }>;
    }
  ): Promise<ScreenDto> {
    const rowCount = Math.min(12, Math.max(1, input.rows ?? 5));
    const cols = Math.min(20, Math.max(2, input.seatsPerRow ?? 8));

    return withTransaction(this.pool, async (client) => {
      const existing = await client.query(
        'SELECT id FROM screens WHERE id = $1 AND theater_id = $2',
        [screenId, theaterId]
      );
      if (existing.rows.length === 0) {
        throw new NotFoundError('Screen not found');
      }

      const dup = await client.query(
        'SELECT id FROM screens WHERE theater_id = $1 AND LOWER(name) = LOWER($2) AND id <> $3',
        [theaterId, input.name.trim(), screenId]
      );
      if (dup.rows.length > 0) {
        throw new ConflictError(`Screen "${input.name.trim()}" already exists in this theater`);
      }

      const res = await client.query<{
        id: string;
        theater_id: string;
        name: string;
        screen_type: string;
        rows: number;
        seats_per_row: number;
      }>(
        `UPDATE screens
         SET name = $1, screen_type = $2, rows = $3, seats_per_row = $4
         WHERE id = $5 AND theater_id = $6
         RETURNING id, theater_id, name, screen_type, rows, seats_per_row`,
        [input.name.trim(), (input.screenType || 'STANDARD').trim(), rowCount, cols, screenId, theaterId]
      );
      const sc = res.rows[0];

      let insertedCount = 0;
      if (input.seats && input.seats.length > 0) {
        await client.query('DELETE FROM screen_seats WHERE screen_id = $1', [screenId]);
        const mapped = input.seats.map((s) => ({
          gridRow: s.gridRow ?? (s.rowLabel.trim().toUpperCase().charCodeAt(0) - 64),
          gridCol: s.gridCol ?? s.seatNumber,
          rowLabel: s.rowLabel.trim(),
          seatNumber: s.seatNumber,
          seatCode: s.seatCode.trim(),
          tier: s.tier.trim(),
        }));
        await client.query(
          `INSERT INTO screen_seats (screen_id, grid_row, grid_col, row_label, seat_number, seat_code, tier)
           SELECT $1, * FROM UNNEST($2::int[], $3::int[], $4::text[], $5::int[], $6::text[], $7::text[])`,
          [
            screenId,
            mapped.map((s) => s.gridRow),
            mapped.map((s) => s.gridCol),
            mapped.map((s) => s.rowLabel),
            mapped.map((s) => s.seatNumber),
            mapped.map((s) => s.seatCode),
            mapped.map((s) => s.tier),
          ]
        );
        insertedCount = mapped.length;
      } else {
        const countRes = await client.query<{ count: string }>(
          'SELECT COUNT(*)::text AS count FROM screen_seats WHERE screen_id = $1',
          [screenId]
        );
        insertedCount = Number(countRes.rows[0]?.count || 0);
      }

      return {
        id: sc.id,
        theaterId: sc.theater_id,
        name: sc.name,
        screenType: sc.screen_type,
        rows: sc.rows,
        seatsPerRow: sc.seats_per_row,
        totalSeats: insertedCount,
      };
    });
  }

  async getShowWithSeats(showId: string): Promise<{ show: ShowDto; seats: SeatDto[] }> {
    const shows = await this.listShows();
    const show = shows.find((s) => s.id === showId);
    if (!show) {
      throw new NotFoundError('Show not found');
    }

    const seatsRes = await this.pool.query<{
      id: string;
      show_id: string;
      grid_row: number;
      grid_col: number;
      row_label: string;
      seat_number: number;
      seat_code: string;
      tier: string;
      price: string | null;
      status: string;
      locked_by: string | null;
      locked_until: string | null;
    }>(
      `SELECT id, show_id, COALESCE(grid_row, 1) AS grid_row, COALESCE(grid_col, seat_number) AS grid_col,
              row_label, seat_number, seat_code, COALESCE(tier, 'REGULAR') AS tier,
              price::text, status, locked_by, locked_until
       FROM seats
       WHERE show_id = $1
       ORDER BY row_label ASC, grid_col ASC, seat_number ASC`,
      [showId]
    );

    const now = Date.now();
    const seats: SeatDto[] = seatsRes.rows.map((row) => {
      const isExpiredLock =
        row.status === SeatStatus.LOCKED &&
        row.locked_until !== null &&
        new Date(row.locked_until).getTime() <= now;

      return {
        id: row.id,
        showId: row.show_id,
        gridRow: Number(row.grid_row),
        gridCol: Number(row.grid_col),
        rowLabel: row.row_label,
        seatNumber: row.seat_number,
        seatCode: row.seat_code,
        tier: row.tier,
        price: row.price !== null ? Number(row.price) : show.price,
        status: isExpiredLock ? SeatStatus.AVAILABLE : (row.status as SeatStatus),
        lockedBy: isExpiredLock ? null : row.locked_by,
        lockedUntil: isExpiredLock ? null : row.locked_until,
      };
    });

    return { show, seats };
  }

  async createShow(input: {
    title: string;
    description?: string;
    category?: string;
    venue?: string;
    city?: string;
    screenId?: string;
    showTime: string;
    price: number;
    currency?: string;
    rows?: number;
    seatsPerRow?: number;
  }) {
    const showId = await withTransaction(this.pool, async (client) => {
      let theaterId: string | null = null;
      let screenId: string | null = null;
      let screenName: string | null = null;
      let venue = input.venue?.trim() || '';
      let city = (input.city || 'Bengaluru').trim();

      let templateSeats: Array<{
        grid_row: number;
        grid_col: number;
        row_label: string;
        seat_number: number;
        seat_code: string;
        tier: string;
      }> = [];

      if (input.screenId) {
        const scRes = await client.query<{
          screen_id: string;
          screen_name: string;
          theater_id: string;
          theater_name: string;
          theater_city: string;
        }>(
          `SELECT sc.id AS screen_id, sc.name AS screen_name,
                  t.id AS theater_id, t.name AS theater_name, t.city AS theater_city
           FROM screens sc
           JOIN theaters t ON t.id = sc.theater_id
           WHERE sc.id = $1`,
          [input.screenId]
        );
        if (scRes.rows.length === 0) {
          throw new NotFoundError('Selected screen not found');
        }
        const info = scRes.rows[0];
        theaterId = info.theater_id;
        screenId = info.screen_id;
        screenName = info.screen_name;
        venue = info.theater_name;
        city = info.theater_city;

        const tmplRes = await client.query<{
          grid_row: number;
          grid_col: number;
          row_label: string;
          seat_number: number;
          seat_code: string;
          tier: string;
        }>(
          `SELECT COALESCE(grid_row, 1) AS grid_row, COALESCE(grid_col, seat_number) AS grid_col,
                  row_label, seat_number, seat_code, tier
           FROM screen_seats
           WHERE screen_id = $1
           ORDER BY row_label ASC, grid_col ASC, seat_number ASC`,
          [screenId]
        );
        templateSeats = tmplRes.rows;
      }

      if (!venue) {
        throw new ValidationError('Either screenId or venue is required');
      }

      const res = await client.query<{ id: string }>(
        `INSERT INTO shows (title, description, category, venue, city, theater_id, screen_id, screen_name, show_time, price, currency, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id`,
        [
          input.title.trim(),
          input.description || null,
          (input.category || 'CONCERT').toUpperCase(),
          venue,
          city,
          theaterId,
          screenId,
          screenName,
          input.showTime,
          input.price,
          input.currency || 'INR',
          ShowStatus.ON_SALE,
        ]
      );
      const id = res.rows[0].id;

      const seatsToInsert =
        templateSeats.length > 0
          ? templateSeats.map((ts) => ({
              gridRow: ts.grid_row,
              gridCol: ts.grid_col,
              rowLabel: ts.row_label,
              seatNumber: ts.seat_number,
              seatCode: ts.seat_code,
              tier: ts.tier,
            }))
          : Array.from(
              { length: Math.min(12, Math.max(1, input.rows ?? 4)) },
              (_, r) => {
                const rowCount = Math.min(12, Math.max(1, input.rows ?? 4));
                const cols = Math.min(20, Math.max(2, input.seatsPerRow ?? 8));
                const rowLabel = String.fromCharCode(65 + r);
                const tier = r === rowCount - 1 ? 'PREMIUM' : 'REGULAR';
                return Array.from({ length: cols }, (_, cIdx) => {
                  const c = cIdx + 1;
                  return {
                    gridRow: r + 1,
                    gridCol: c,
                    rowLabel,
                    seatNumber: c,
                    seatCode: `${rowLabel}${c}`,
                    tier,
                  };
                });
              }
            ).flat();

      if (seatsToInsert.length > 0) {
        await client.query(
          `INSERT INTO seats (show_id, grid_row, grid_col, row_label, seat_number, seat_code, tier)
           SELECT $1, * FROM UNNEST($2::int[], $3::int[], $4::text[], $5::int[], $6::text[], $7::text[])`,
          [
            id,
            seatsToInsert.map((s) => s.gridRow),
            seatsToInsert.map((s) => s.gridCol),
            seatsToInsert.map((s) => s.rowLabel),
            seatsToInsert.map((s) => s.seatNumber),
            seatsToInsert.map((s) => s.seatCode),
            seatsToInsert.map((s) => s.tier),
          ]
        );
      }

      return id;
    });

    return this.getShowWithSeats(showId);
  }

  async updateShowStatus(showId: string, status: ShowStatus) {
    const res = await this.pool.query(
      `UPDATE shows SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id`,
      [status, showId]
    );
    if (res.rowCount === 0) {
      throw new NotFoundError('Show not found');
    }
    return this.getShowWithSeats(showId);
  }

  async deleteShow(showId: string): Promise<{ deleted: boolean; deletedCount: number; id: string }> {
    const targetRes = await this.pool.query<{
      id: string;
      title: string;
      theater_id: string | null;
      screen_id: string | null;
      show_time: string;
    }>(
      'SELECT id, title, theater_id, screen_id, show_time FROM shows WHERE id = $1',
      [showId]
    );
    if (targetRes.rows.length === 0) {
      throw new NotFoundError('Show not found');
    }
    const target = targetRes.rows[0];

    // Delete this same showtime slot across all active/upcoming dates in the theater/screen
    const delRes = await this.pool.query(
      `DELETE FROM shows
       WHERE title = $1
         AND theater_id IS NOT DISTINCT FROM $2
         AND screen_id IS NOT DISTINCT FROM $3
         AND EXTRACT(HOUR FROM show_time AT TIME ZONE 'UTC') = EXTRACT(HOUR FROM $4::timestamptz AT TIME ZONE 'UTC')
         AND EXTRACT(MINUTE FROM show_time AT TIME ZONE 'UTC') = EXTRACT(MINUTE FROM $4::timestamptz AT TIME ZONE 'UTC')`,
      [target.title, target.theater_id, target.screen_id, target.show_time]
    );

    return { deleted: true, deletedCount: delRes.rowCount || 1, id: showId };
  }

  async deleteCatalogShow(catalogId: string): Promise<{ deleted: boolean; id: string }> {
    const res = await this.pool.query('DELETE FROM catalog_shows WHERE id = $1 RETURNING id', [
      catalogId,
    ]);
    if (res.rowCount === 0) {
      throw new NotFoundError('Catalog show not found');
    }
    return { deleted: true, id: catalogId };
  }

  async lockSeats(showId: string, seatIds: string[], userId: string) {
    if (seatIds.length === 0) {
      throw new ValidationError('At least one seatId is required');
    }
    const uniqueSeatIds = [...new Set(seatIds)];
    const ttl = config.seatLockTtlSeconds;
    const acquiredLocks: string[] = [];

    try {
      // 1. Acquire atomic Valkey TTL locks for every seat
      for (const seatId of uniqueSeatIds) {
        const key = this.lockKey(showId, seatId);
        const ok = await this.valkey.acquireLock(key, userId, ttl);
        if (!ok) {
          throw new ConflictError(`Seat ${seatId} is currently locked by another user`);
        }
        acquiredLocks.push(seatId);
      }

      // 2. Persist lock in Postgres atomically
      const lockedSeats = await withTransaction(this.pool, async (client) => {
        const showCheck = await client.query<{ status: string; price: string; title: string; currency: string }>(
          'SELECT status, price::text, title, currency FROM shows WHERE id = $1',
          [showId]
        );
        if (showCheck.rows.length === 0) {
          throw new NotFoundError('Show not found');
        }
        if (showCheck.rows[0].status !== ShowStatus.ON_SALE) {
          throw new ValidationError('Show is not currently on sale');
        }

        const updatedRes = await client.query<{
          id: string;
          seat_code: string;
          locked_until: string;
          seat_price: string | null;
        }>(
          `UPDATE seats
           SET status = 'LOCKED',
               locked_by = $1,
               locked_until = NOW() + ($2 || ' seconds')::interval
           WHERE show_id = $3
             AND id = ANY($4::uuid[])
             AND (
               status = 'AVAILABLE'
               OR (status = 'LOCKED' AND (locked_until < NOW() OR locked_by = $1))
             )
           RETURNING id, seat_code, locked_until, price::text AS seat_price`,
          [userId, String(ttl), showId, uniqueSeatIds]
        );

        if (updatedRes.rowCount !== uniqueSeatIds.length) {
          throw new ConflictError('One or more selected seats are no longer available');
        }

        const fallbackUnitPrice = Number(showCheck.rows[0].price);
        const totalAmount = updatedRes.rows.reduce(
          (sum, r) => sum + (r.seat_price !== null ? Number(r.seat_price) : fallbackUnitPrice),
          0
        );

        return {
          showTitle: showCheck.rows[0].title,
          totalAmount,
          currency: showCheck.rows[0].currency,
          seats: updatedRes.rows,
        };
      });

      return {
        showId,
        showTitle: lockedSeats.showTitle,
        ttlSeconds: ttl,
        totalAmount: lockedSeats.totalAmount,
        currency: lockedSeats.currency,
        seats: lockedSeats.seats.map((s) => ({
          id: s.id,
          seatCode: s.seat_code,
          lockedUntil: s.locked_until,
        })),
      };
    } catch (err) {
      // Rollback any Valkey locks acquired in this attempt
      for (const seatId of acquiredLocks) {
        await this.valkey.releaseLock(this.lockKey(showId, seatId), userId);
      }
      throw err;
    }
  }

  async unlockSeats(showId: string, seatIds: string[], userId: string) {
    const uniqueSeatIds = [...new Set(seatIds)];
    for (const seatId of uniqueSeatIds) {
      await this.valkey.releaseLock(this.lockKey(showId, seatId), userId);
    }

    await this.pool.query(
      `UPDATE seats
       SET status = 'AVAILABLE', locked_by = NULL, locked_until = NULL
       WHERE show_id = $1 AND id = ANY($2::uuid[]) AND status = 'LOCKED' AND locked_by = $3`,
      [showId, uniqueSeatIds, userId]
    );

    return { unlocked: true, seatIds: uniqueSeatIds };
  }

  async verifyLocksForCheckout(showId: string, seatIds: string[], userId: string) {
    const uniqueSeatIds = [...new Set(seatIds)];
    const res = await this.pool.query<{
      id: string;
      seat_code: string;
      status: string;
      locked_by: string | null;
      lock_not_expired: boolean;
      show_title: string;
      price: string;
      seat_price: string | null;
      currency: string;
    }>(
      `SELECT st.id, st.seat_code, st.status, st.locked_by,
              (st.locked_until IS NOT NULL AND st.locked_until > NOW()) AS lock_not_expired,
              st.price::text AS seat_price,
              s.title AS show_title, s.price::text, s.currency
       FROM seats st
       JOIN shows s ON s.id = st.show_id
       WHERE st.show_id = $1 AND st.id = ANY($2::uuid[])`,
      [showId, uniqueSeatIds]
    );

    if (res.rows.length !== uniqueSeatIds.length) {
      throw new NotFoundError('One or more seats not found for this show');
    }

    for (const row of res.rows) {
      if (row.status === SeatStatus.BOOKED) {
        throw new ConflictError(`Seat ${row.seat_code} is already booked`);
      }
      const lockValid =
        row.status === SeatStatus.LOCKED &&
        row.locked_by === userId &&
        row.lock_not_expired === true;

      if (!lockValid) {
        throw new ConflictError(`Seat ${row.seat_code} lock expired or held by another user`);
      }
    }

    const fallbackUnitPrice = Number(res.rows[0].price);
    const totalAmount = res.rows.reduce(
      (sum, r) => sum + (r.seat_price !== null ? Number(r.seat_price) : fallbackUnitPrice),
      0
    );
    return {
      showId,
      showTitle: res.rows[0].show_title,
      currency: res.rows[0].currency,
      totalAmount,
      seatIds: res.rows.map((r) => r.id),
      seatLabels: res.rows.map((r) => r.seat_code),
    };
  }

  async markSeatsBooked(showId: string, seatIds: string[], userId: string): Promise<void> {
    await this.pool.query(
      `UPDATE seats
       SET status = 'BOOKED', booked_by = $1, locked_by = NULL, locked_until = NULL
       WHERE show_id = $2 AND id = ANY($3::uuid[])`,
      [userId, showId, seatIds]
    );

    for (const seatId of seatIds) {
      await this.valkey.releaseLock(this.lockKey(showId, seatId), userId);
    }
  }

  async releaseSeatsOnFailure(showId: string, seatIds: string[], userId: string): Promise<void> {
    await this.pool.query(
      `UPDATE seats
       SET status = 'AVAILABLE', locked_by = NULL, locked_until = NULL, booked_by = NULL
       WHERE show_id = $1 AND id = ANY($2::uuid[]) AND (locked_by = $3 OR booked_by = $3)`,
      [showId, seatIds, userId]
    );

    for (const seatId of seatIds) {
      await this.valkey.releaseLock(this.lockKey(showId, seatId), userId);
    }
  }

  async getStats() {
    const showRes = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM shows');
    const seatRes = await this.pool.query<{
      total: string;
      booked: string;
      locked: string;
      available: string;
    }>(
      `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE status = 'BOOKED')::text AS booked,
              COUNT(*) FILTER (WHERE status = 'LOCKED' AND locked_until >= NOW())::text AS locked,
              COUNT(*) FILTER (WHERE status = 'AVAILABLE' OR (status = 'LOCKED' AND locked_until < NOW()))::text AS available
       FROM seats`
    );
    const s = seatRes.rows[0];
    return {
      totalShows: Number(showRes.rows[0]?.count || 0),
      totalSeats: Number(s?.total || 0),
      bookedSeats: Number(s?.booked || 0),
      lockedSeats: Number(s?.locked || 0),
      availableSeats: Number(s?.available || 0),
    };
  }
}
