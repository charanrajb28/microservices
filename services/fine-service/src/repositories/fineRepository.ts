import { Pool, PoolClient } from 'pg';
import { FineStatus } from '@college-library/shared-types';

export interface FinePolicyDto {
  id: number;
  name: string;
  dailyRate: number;
  graceDays: number;
  maxFineCap: number;
  currency: string;
  isActive: boolean;
}

export interface FineDto {
  id: string;
  borrowingId: string;
  userId: string;
  userEmail: string | null;
  bookTitle: string | null;
  accessionNumber: string | null;
  overdueDays: number;
  amount: number;
  currency: string;
  status: FineStatus;
  waivedBy: string | null;
  waiveReason: string | null;
  createdAt: Date;
}

export class FineRepository {
  constructor(private readonly pool: Pool) {}

  async getActivePolicy(): Promise<FinePolicyDto> {
    const { rows } = await this.pool.query(
      `SELECT * FROM fine_policies WHERE is_active = TRUE ORDER BY id ASC LIMIT 1`
    );
    const r = rows[0];
    if (!r) {
      return {
        id: 1,
        name: 'default',
        dailyRate: 5,
        graceDays: 0,
        maxFineCap: 500,
        currency: 'INR',
        isActive: true,
      };
    }
    return {
      id: Number(r.id),
      name: r.name as string,
      dailyRate: Number(r.daily_rate),
      graceDays: Number(r.grace_days),
      maxFineCap: Number(r.max_fine_cap),
      currency: r.currency as string,
      isActive: Boolean(r.is_active),
    };
  }

  async updateActivePolicy(updates: {
    dailyRate?: number;
    graceDays?: number;
    maxFineCap?: number;
    currency?: string;
  }): Promise<FinePolicyDto> {
    const { rows } = await this.pool.query(
      `UPDATE fine_policies
       SET daily_rate = COALESCE($1, daily_rate),
           grace_days = COALESCE($2, grace_days),
           max_fine_cap = COALESCE($3, max_fine_cap),
           currency = COALESCE($4, currency),
           updated_at = NOW()
       WHERE is_active = TRUE
       RETURNING *`,
      [
        updates.dailyRate ?? null,
        updates.graceDays ?? null,
        updates.maxFineCap ?? null,
        updates.currency ?? null,
      ]
    );
    const r = rows[0];
    return {
      id: Number(r.id),
      name: r.name as string,
      dailyRate: Number(r.daily_rate),
      graceDays: Number(r.grace_days),
      maxFineCap: Number(r.max_fine_cap),
      currency: r.currency as string,
      isActive: Boolean(r.is_active),
    };
  }

  async findById(id: string): Promise<FineDto | null> {
    const { rows } = await this.pool.query(`SELECT * FROM fines WHERE id = $1`, [id]);
    return rows[0] ? this.mapFine(rows[0]) : null;
  }

  async findByBorrowingId(borrowingId: string): Promise<FineDto | null> {
    const { rows } = await this.pool.query(`SELECT * FROM fines WHERE borrowing_id = $1`, [
      borrowingId,
    ]);
    return rows[0] ? this.mapFine(rows[0]) : null;
  }

  async createFine(
    client: PoolClient,
    input: {
      borrowingId: string;
      userId: string;
      userEmail?: string;
      bookTitle?: string;
      accessionNumber?: string;
      overdueDays: number;
      amount: number;
      currency: string;
    }
  ): Promise<FineDto> {
    const { rows } = await client.query(
      `INSERT INTO fines (
         borrowing_id, user_id, user_email, book_title, accession_number, overdue_days, amount, currency, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING')
       ON CONFLICT (borrowing_id) DO UPDATE SET updated_at = NOW()
       RETURNING *`,
      [
        input.borrowingId,
        input.userId,
        input.userEmail || null,
        input.bookTitle || null,
        input.accessionNumber || null,
        input.overdueDays,
        input.amount,
        input.currency,
      ]
    );
    return this.mapFine(rows[0]);
  }

  async recordPayment(
    client: PoolClient,
    input: {
      fineId: string;
      userId: string;
      amount: number;
      method: string;
      transactionRef?: string;
      recordedBy?: string;
    }
  ) {
    const payRes = await client.query(
      `INSERT INTO fine_payments (fine_id, user_id, amount, method, transaction_ref, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        input.fineId,
        input.userId,
        input.amount,
        input.method,
        input.transactionRef || null,
        input.recordedBy || null,
      ]
    );

    const fineRes = await client.query(
      `UPDATE fines SET status = 'PAID', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [input.fineId]
    );

    return {
      payment: payRes.rows[0],
      fine: this.mapFine(fineRes.rows[0]),
    };
  }

  async waiveFine(fineId: string, waivedBy: string, reason: string): Promise<FineDto> {
    const { rows } = await this.pool.query(
      `UPDATE fines
       SET status = 'WAIVED', waived_by = $2, waive_reason = $3, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [fineId, waivedBy, reason]
    );
    return this.mapFine(rows[0]);
  }

  async listFines(params: {
    userId?: string;
    status?: string;
    page: number;
    limit: number;
  }): Promise<{ fines: FineDto[]; total: number }> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (params.userId) {
      values.push(params.userId);
      conditions.push(`user_id = $${values.length}`);
    }
    if (params.status) {
      values.push(params.status);
      conditions.push(`status = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (params.page - 1) * params.limit;

    const countRes = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM fines ${whereClause}`,
      values
    );

    values.push(params.limit, offset);
    const { rows } = await this.pool.query(
      `SELECT * FROM fines ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    return {
      fines: rows.map((r) => this.mapFine(r)),
      total: Number(countRes.rows[0]?.count || 0),
    };
  }

  async getUserSummary(userId: string) {
    const { rows } = await this.pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'PENDING') AS pending_count,
         COALESCE(SUM(amount) FILTER (WHERE status = 'PENDING'), 0) AS pending_amount,
         COALESCE(SUM(amount) FILTER (WHERE status = 'PAID'), 0) AS paid_amount
       FROM fines
       WHERE user_id = $1`,
      [userId]
    );
    const r = rows[0];
    return {
      pendingCount: Number(r.pending_count),
      pendingAmount: Number(r.pending_amount),
      paidAmount: Number(r.paid_amount),
    };
  }

  async getReports() {
    const { rows } = await this.pool.query(`
      SELECT
        COUNT(*) AS total_fines,
        COUNT(*) FILTER (WHERE status = 'PENDING') AS pending_count,
        COUNT(*) FILTER (WHERE status = 'PAID') AS paid_count,
        COUNT(*) FILTER (WHERE status = 'WAIVED') AS waived_count,
        COALESCE(SUM(amount) FILTER (WHERE status = 'PENDING'), 0) AS total_pending_amount,
        COALESCE(SUM(amount) FILTER (WHERE status = 'PAID'), 0) AS total_collected_amount,
        COALESCE(SUM(amount) FILTER (WHERE status = 'WAIVED'), 0) AS total_waived_amount
      FROM fines
    `);
    const r = rows[0];
    return {
      totalFines: Number(r.total_fines),
      pendingCount: Number(r.pending_count),
      paidCount: Number(r.paid_count),
      waivedCount: Number(r.waived_count),
      totalPendingAmount: Number(r.total_pending_amount),
      totalCollectedAmount: Number(r.total_collected_amount),
      totalWaivedAmount: Number(r.total_waived_amount),
    };
  }

  private mapFine(row: Record<string, unknown>): FineDto {
    return {
      id: row.id as string,
      borrowingId: row.borrowing_id as string,
      userId: row.user_id as string,
      userEmail: (row.user_email as string) || null,
      bookTitle: (row.book_title as string) || null,
      accessionNumber: (row.accession_number as string) || null,
      overdueDays: Number(row.overdue_days),
      amount: Number(row.amount),
      currency: row.currency as string,
      status: row.status as FineStatus,
      waivedBy: (row.waived_by as string) || null,
      waiveReason: (row.waive_reason as string) || null,
      createdAt: row.created_at as Date,
    };
  }
}
