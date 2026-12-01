import { Pool, PoolClient } from 'pg';
import { ReservationStatus } from '@college-library/shared-types';

export interface ReservationDto {
  id: string;
  userId: string;
  userEmail: string | null;
  bookId: string;
  bookTitle: string | null;
  copyId: string | null;
  queuePosition: number;
  status: ReservationStatus;
  readyAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

export class ReservationRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<ReservationDto | null> {
    const { rows } = await this.pool.query(`SELECT * FROM reservations WHERE id = $1`, [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findActiveByUserAndBook(userId: string, bookId: string): Promise<ReservationDto | null> {
    const { rows } = await this.pool.query(
      `SELECT * FROM reservations
       WHERE user_id = $1 AND book_id = $2 AND status IN ('QUEUED', 'READY')
       LIMIT 1`,
      [userId, bookId]
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async getNextQueuePosition(client: PoolClient, bookId: string): Promise<number> {
    const { rows } = await client.query<{ max_pos: string | null }>(
      `SELECT MAX(queue_position) AS max_pos
       FROM reservations
       WHERE book_id = $1 AND status IN ('QUEUED', 'READY')`,
      [bookId]
    );
    return Number(rows[0]?.max_pos || 0) + 1;
  }

  async createReservation(
    client: PoolClient,
    input: {
      userId: string;
      userEmail?: string;
      bookId: string;
      bookTitle?: string;
      queuePosition: number;
    }
  ): Promise<ReservationDto> {
    const { rows } = await client.query(
      `INSERT INTO reservations (user_id, user_email, book_id, book_title, queue_position, status)
       VALUES ($1, $2, $3, $4, $5, 'QUEUED')
       RETURNING *`,
      [input.userId, input.userEmail || null, input.bookId, input.bookTitle || null, input.queuePosition]
    );
    return this.mapRow(rows[0]);
  }

  async findNextQueuedForBook(client: PoolClient, bookId: string): Promise<ReservationDto | null> {
    const { rows } = await client.query(
      `SELECT * FROM reservations
       WHERE book_id = $1 AND status = 'QUEUED'
       ORDER BY queue_position ASC, created_at ASC
       LIMIT 1
       FOR UPDATE SKIP LOCKED`,
      [bookId]
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async markReady(
    client: PoolClient,
    reservationId: string,
    copyId: string,
    expiresAt: Date
  ): Promise<ReservationDto> {
    const { rows } = await client.query(
      `UPDATE reservations
       SET status = 'READY', copy_id = $2, ready_at = NOW(), expires_at = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [reservationId, copyId, expiresAt]
    );
    return this.mapRow(rows[0]);
  }

  async updateStatus(
    client: PoolClient | Pool,
    reservationId: string,
    status: ReservationStatus
  ): Promise<ReservationDto> {
    const { rows } = await client.query(
      `UPDATE reservations SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [reservationId, status]
    );
    return this.mapRow(rows[0]);
  }

  async findExpiredReady(): Promise<ReservationDto[]> {
    const { rows } = await this.pool.query(
      `SELECT * FROM reservations WHERE status = 'READY' AND expires_at < NOW()`
    );
    return rows.map((r) => this.mapRow(r));
  }

  async listReservations(params: {
    userId?: string;
    bookId?: string;
    status?: string;
    page: number;
    limit: number;
  }): Promise<{ reservations: ReservationDto[]; total: number }> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (params.userId) {
      values.push(params.userId);
      conditions.push(`user_id = $${values.length}`);
    }
    if (params.bookId) {
      values.push(params.bookId);
      conditions.push(`book_id = $${values.length}`);
    }
    if (params.status) {
      values.push(params.status);
      conditions.push(`status = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (params.page - 1) * params.limit;

    const countRes = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM reservations ${whereClause}`,
      values
    );

    values.push(params.limit, offset);
    const { rows } = await this.pool.query(
      `SELECT * FROM reservations ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    return {
      reservations: rows.map((r) => this.mapRow(r)),
      total: Number(countRes.rows[0]?.count || 0),
    };
  }

  private mapRow(row: Record<string, unknown>): ReservationDto {
    return {
      id: row.id as string,
      userId: row.user_id as string,
      userEmail: (row.user_email as string) || null,
      bookId: row.book_id as string,
      bookTitle: (row.book_title as string) || null,
      copyId: (row.copy_id as string) || null,
      queuePosition: Number(row.queue_position),
      status: row.status as ReservationStatus,
      readyAt: (row.ready_at as Date) || null,
      expiresAt: (row.expires_at as Date) || null,
      createdAt: row.created_at as Date,
    };
  }
}
