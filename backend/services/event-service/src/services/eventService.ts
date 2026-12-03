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

export interface ShowDto {
  id: string;
  title: string;
  description: string | null;
  category: string;
  venue: string;
  city: string;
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
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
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
      venue: string;
      city: string;
      show_time: string;
      price: string;
      currency: string;
      status: string;
      total_seats: string;
      available_seats: string;
    }>(
      `SELECT s.id, s.title, s.description, s.category, s.venue, s.city,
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
      venue: r.venue,
      city: r.city,
      showTime: r.show_time,
      price: Number(r.price),
      currency: r.currency,
      status: r.status,
      totalSeats: Number(r.total_seats),
      availableSeats: Number(r.available_seats),
    }));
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
      row_label: string;
      seat_number: number;
      seat_code: string;
      status: string;
      locked_by: string | null;
      locked_until: string | null;
    }>(
      `SELECT id, show_id, row_label, seat_number, seat_code, status, locked_by, locked_until
       FROM seats
       WHERE show_id = $1
       ORDER BY row_label ASC, seat_number ASC`,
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
        rowLabel: row.row_label,
        seatNumber: row.seat_number,
        seatCode: row.seat_code,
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
    venue: string;
    city?: string;
    showTime: string;
    price: number;
    currency?: string;
    rows?: number;
    seatsPerRow?: number;
  }) {
    const rowCount = Math.min(12, Math.max(1, input.rows ?? 4));
    const cols = Math.min(20, Math.max(2, input.seatsPerRow ?? 8));

    const showId = await withTransaction(this.pool, async (client) => {
      const res = await client.query<{ id: string }>(
        `INSERT INTO shows (title, description, category, venue, city, show_time, price, currency, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          input.title.trim(),
          input.description || null,
          (input.category || 'CONCERT').toUpperCase(),
          input.venue.trim(),
          (input.city || 'Bengaluru').trim(),
          input.showTime,
          input.price,
          input.currency || 'INR',
          ShowStatus.ON_SALE,
        ]
      );
      const id = res.rows[0].id;

      for (let r = 0; r < rowCount; r++) {
        const rowLabel = String.fromCharCode(65 + r);
        for (let c = 1; c <= cols; c++) {
          await client.query(
            `INSERT INTO seats (show_id, row_label, seat_number, seat_code)
             VALUES ($1, $2, $3, $4)`,
            [id, rowLabel, c, `${rowLabel}${c}`]
          );
        }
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

        const updatedRes = await client.query<{ id: string; seat_code: string; locked_until: string }>(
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
           RETURNING id, seat_code, locked_until`,
          [userId, String(ttl), showId, uniqueSeatIds]
        );

        if (updatedRes.rowCount !== uniqueSeatIds.length) {
          throw new ConflictError('One or more selected seats are no longer available');
        }

        return {
          showTitle: showCheck.rows[0].title,
          unitPrice: Number(showCheck.rows[0].price),
          currency: showCheck.rows[0].currency,
          seats: updatedRes.rows,
        };
      });

      return {
        showId,
        showTitle: lockedSeats.showTitle,
        ttlSeconds: ttl,
        totalAmount: lockedSeats.unitPrice * lockedSeats.seats.length,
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
      locked_until: string | null;
      show_title: string;
      price: string;
      currency: string;
    }>(
      `SELECT st.id, st.seat_code, st.status, st.locked_by, st.locked_until,
              s.title AS show_title, s.price::text, s.currency
       FROM seats st
       JOIN shows s ON s.id = st.show_id
       WHERE st.show_id = $1 AND st.id = ANY($2::uuid[])`,
      [showId, uniqueSeatIds]
    );

    if (res.rows.length !== uniqueSeatIds.length) {
      throw new NotFoundError('One or more seats not found for this show');
    }

    const now = Date.now();
    for (const row of res.rows) {
      if (row.status === SeatStatus.BOOKED) {
        throw new ConflictError(`Seat ${row.seat_code} is already booked`);
      }
      const lockValid =
        row.status === SeatStatus.LOCKED &&
        row.locked_by === userId &&
        row.locked_until !== null &&
        new Date(row.locked_until).getTime() > now;

      if (!lockValid) {
        throw new ConflictError(`Seat ${row.seat_code} lock expired or held by another user`);
      }
    }

    const unitPrice = Number(res.rows[0].price);
    return {
      showId,
      showTitle: res.rows[0].show_title,
      currency: res.rows[0].currency,
      totalAmount: unitPrice * res.rows.length,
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
