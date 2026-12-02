import { Pool, PoolClient } from 'pg';
import { BorrowingStatus, UserRole } from '@college-library/shared-types';

export interface BorrowingPolicy {
  role: UserRole;
  maxBooks: number;
  loanDays: number;
  maxRenewals: number;
}

export interface BorrowingRecordDto {
  id: string;
  userId: string;
  userEmail: string | null;
  userName: string | null;
  userDepartment: string | null;
  bookId: string;
  bookTitle: string | null;
  copyId: string;
  accessionNumber: string;
  issuedBy: string;
  issuedAt: Date;
  dueDate: Date;
  returnedAt: Date | null;
  renewalCount: number;
  status: BorrowingStatus;
}

export class BorrowingRepository {
  constructor(private readonly pool: Pool) {}

  async getPolicy(role: string): Promise<BorrowingPolicy> {
    const { rows } = await this.pool.query(
      `SELECT role, max_books, loan_days, max_renewals FROM borrowing_policies WHERE role = $1`,
      [role]
    );
    if (!rows[0]) {
      return { role: UserRole.STUDENT, maxBooks: 5, loanDays: 14, maxRenewals: 2 };
    }
    return {
      role: rows[0].role as UserRole,
      maxBooks: Number(rows[0].max_books),
      loanDays: Number(rows[0].loan_days),
      maxRenewals: Number(rows[0].max_renewals),
    };
  }

  async listPolicies(): Promise<BorrowingPolicy[]> {
    const { rows } = await this.pool.query(
      `SELECT role, max_books, loan_days, max_renewals FROM borrowing_policies ORDER BY role ASC`
    );
    return rows.map((r) => ({
      role: r.role as UserRole,
      maxBooks: Number(r.max_books),
      loanDays: Number(r.loan_days),
      maxRenewals: Number(r.max_renewals),
    }));
  }

  async updatePolicy(
    role: UserRole,
    updates: { maxBooks?: number; loanDays?: number; maxRenewals?: number }
  ): Promise<BorrowingPolicy> {
    const { rows } = await this.pool.query(
      `UPDATE borrowing_policies
       SET max_books = COALESCE($2, max_books),
           loan_days = COALESCE($3, loan_days),
           max_renewals = COALESCE($4, max_renewals),
           updated_at = NOW()
       WHERE role = $1
       RETURNING role, max_books, loan_days, max_renewals`,
      [role, updates.maxBooks ?? null, updates.loanDays ?? null, updates.maxRenewals ?? null]
    );
    return {
      role: rows[0].role as UserRole,
      maxBooks: Number(rows[0].max_books),
      loanDays: Number(rows[0].loan_days),
      maxRenewals: Number(rows[0].max_renewals),
    };
  }

  async countActiveBorrowings(userId: string): Promise<number> {
    const { rows } = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM borrowing_records WHERE user_id = $1 AND status IN ('ACTIVE', 'OVERDUE')`,
      [userId]
    );
    return Number(rows[0]?.count || 0);
  }

  async findById(id: string): Promise<BorrowingRecordDto | null> {
    const { rows } = await this.pool.query(`SELECT * FROM borrowing_records WHERE id = $1`, [id]);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findActiveByAccession(accessionNumber: string): Promise<BorrowingRecordDto | null> {
    const { rows } = await this.pool.query(
      `SELECT * FROM borrowing_records
       WHERE UPPER(accession_number) = UPPER($1) AND status IN ('ACTIVE', 'OVERDUE')
       LIMIT 1`,
      [accessionNumber]
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async createRecord(
    client: PoolClient,
    input: {
      userId: string;
      userEmail?: string;
      userName?: string;
      userDepartment?: string;
      bookId: string;
      bookTitle?: string;
      copyId: string;
      accessionNumber: string;
      issuedBy: string;
      dueDate: Date;
    }
  ): Promise<BorrowingRecordDto> {
    const { rows } = await client.query(
      `INSERT INTO borrowing_records (
         user_id, user_email, user_name, user_department,
         book_id, book_title, copy_id, accession_number, issued_by, due_date, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'ACTIVE')
       RETURNING *`,
      [
        input.userId,
        input.userEmail || null,
        input.userName || null,
        input.userDepartment || null,
        input.bookId,
        input.bookTitle || null,
        input.copyId,
        input.accessionNumber,
        input.issuedBy,
        input.dueDate,
      ]
    );
    return this.mapRow(rows[0]);
  }

  async closeRecord(client: PoolClient, id: string, returnedAt: Date): Promise<BorrowingRecordDto> {
    const { rows } = await client.query(
      `UPDATE borrowing_records
       SET status = 'RETURNED', returned_at = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, returnedAt]
    );
    return this.mapRow(rows[0]);
  }

  async renewRecord(id: string, newDueDate: Date): Promise<BorrowingRecordDto> {
    const { rows } = await this.pool.query(
      `UPDATE borrowing_records
       SET due_date = $2, renewal_count = renewal_count + 1, updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id, newDueDate]
    );
    return this.mapRow(rows[0]);
  }

  async listRecords(params: {
    userId?: string;
    status?: string;
    overdueOnly?: boolean;
    page: number;
    limit: number;
  }): Promise<{ records: BorrowingRecordDto[]; total: number }> {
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
    if (params.overdueOnly) {
      conditions.push(`status IN ('ACTIVE', 'OVERDUE') AND due_date < NOW()`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (params.page - 1) * params.limit;

    const countRes = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM borrowing_records ${whereClause}`,
      values
    );

    values.push(params.limit, offset);
    const { rows } = await this.pool.query(
      `SELECT * FROM borrowing_records ${whereClause}
       ORDER BY issued_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    return {
      records: rows.map((r) => this.mapRow(r)),
      total: Number(countRes.rows[0]?.count || 0),
    };
  }

  async getStats() {
    const summaryRes = await this.pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status IN ('ACTIVE', 'OVERDUE')) AS active_borrowings,
        COUNT(*) FILTER (WHERE status IN ('ACTIVE', 'OVERDUE') AND due_date < NOW()) AS overdue_borrowings,
        COUNT(*) FILTER (WHERE issued_at::date = CURRENT_DATE) AS issued_today,
        COUNT(*) FILTER (WHERE returned_at::date = CURRENT_DATE) AS returned_today,
        COUNT(*) AS total_transactions
      FROM borrowing_records
    `);

    const deptRes = await this.pool.query(`
      SELECT COALESCE(user_department, 'Unassigned') AS department, COUNT(*) AS count
      FROM borrowing_records
      GROUP BY COALESCE(user_department, 'Unassigned')
      ORDER BY count DESC
      LIMIT 10
    `);

    const topBooksRes = await this.pool.query(`
      SELECT book_id, COALESCE(MAX(book_title), 'Unknown Title') AS title, COUNT(*) AS borrow_count
      FROM borrowing_records
      GROUP BY book_id
      ORDER BY borrow_count DESC
      LIMIT 10
    `);

    const monthlyRes = await this.pool.query(`
      SELECT to_char(date_trunc('month', issued_at), 'YYYY-MM') AS month,
             COUNT(*) AS issued_count,
             COUNT(*) FILTER (WHERE returned_at IS NOT NULL) AS returned_count
      FROM borrowing_records
      WHERE issued_at >= NOW() - INTERVAL '6 months'
      GROUP BY date_trunc('month', issued_at)
      ORDER BY month ASC
    `);

    const s = summaryRes.rows[0];
    return {
      activeBorrowings: Number(s.active_borrowings),
      overdueBorrowings: Number(s.overdue_borrowings),
      issuedToday: Number(s.issued_today),
      returnedToday: Number(s.returned_today),
      totalTransactions: Number(s.total_transactions),
      departmentStats: deptRes.rows.map((r) => ({
        department: r.department as string,
        count: Number(r.count),
      })),
      mostBorrowedBooks: topBooksRes.rows.map((r) => ({
        bookId: r.book_id as string,
        title: r.title as string,
        borrowCount: Number(r.borrow_count),
      })),
      monthlyCirculation: monthlyRes.rows.map((r) => ({
        month: r.month as string,
        issuedCount: Number(r.issued_count),
        returnedCount: Number(r.returned_count),
      })),
    };
  }

  private mapRow(row: Record<string, unknown>): BorrowingRecordDto {
    const dueDate = new Date(row.due_date as string);
    const rawStatus = row.status as BorrowingStatus;
    const effectiveStatus =
      rawStatus === BorrowingStatus.ACTIVE && dueDate < new Date()
        ? BorrowingStatus.OVERDUE
        : rawStatus;

    return {
      id: row.id as string,
      userId: row.user_id as string,
      userEmail: (row.user_email as string) || null,
      userName: (row.user_name as string) || null,
      userDepartment: (row.user_department as string) || null,
      bookId: row.book_id as string,
      bookTitle: (row.book_title as string) || null,
      copyId: row.copy_id as string,
      accessionNumber: row.accession_number as string,
      issuedBy: row.issued_by as string,
      issuedAt: row.issued_at as Date,
      dueDate,
      returnedAt: (row.returned_at as Date) || null,
      renewalCount: Number(row.renewal_count),
      status: effectiveStatus,
    };
  }
}
