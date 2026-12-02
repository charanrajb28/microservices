import { Pool, PoolClient } from 'pg';
import { AccountStatus, UserRole } from '@college-library/shared-types';

export interface UserRecord {
  id: string;
  email: string;
  password_hash: string;
  usn_or_employee_id: string | null;
  status: AccountStatus;
  is_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface UserWithProfile {
  id: string;
  email: string;
  usnOrEmployeeId: string | null;
  status: AccountStatus;
  isVerified: boolean;
  fullName: string;
  department: string | null;
  phone: string | null;
  semester: number | null;
  address: string | null;
  roles: UserRole[];
  createdAt: Date;
}

export class UserRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const { rows } = await this.pool.query<UserRecord>(
      `SELECT * FROM users WHERE LOWER(email) = LOWER($1)`,
      [email]
    );
    return rows[0] || null;
  }

  async findById(id: string): Promise<UserWithProfile | null> {
    const { rows } = await this.pool.query(
      `SELECT u.id, u.email, u.usn_or_employee_id, u.status, u.is_verified, u.created_at,
              p.full_name, p.department, p.phone, p.semester, p.address,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = $1
       GROUP BY u.id, p.user_id`,
      [id]
    );
    if (!rows[0]) return null;
    return this.mapRow(rows[0]);
  }

  async findByUsnOrEmployeeId(usn: string): Promise<UserWithProfile | null> {
    const { rows } = await this.pool.query(
      `SELECT u.id, u.email, u.usn_or_employee_id, u.status, u.is_verified, u.created_at,
              p.full_name, p.department, p.phone, p.semester, p.address,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE UPPER(u.usn_or_employee_id) = UPPER($1)
       GROUP BY u.id, p.user_id`,
      [usn]
    );
    if (!rows[0]) return null;
    return this.mapRow(rows[0]);
  }

  async searchUsers(params: {
    query?: string;
    role?: string;
    status?: string;
    page: number;
    limit: number;
  }): Promise<{ users: UserWithProfile[]; total: number }> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (params.query) {
      values.push(`%${params.query}%`);
      const idx = values.length;
      conditions.push(
        `(u.email ILIKE $${idx} OR p.full_name ILIKE $${idx} OR u.usn_or_employee_id ILIKE $${idx})`
      );
    }
    if (params.status) {
      values.push(params.status);
      conditions.push(`u.status = $${values.length}`);
    }
    if (params.role) {
      values.push(params.role);
      conditions.push(
        `EXISTS (SELECT 1 FROM user_roles ur2 JOIN roles r2 ON r2.id = ur2.role_id WHERE ur2.user_id = u.id AND r2.name = $${values.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (params.page - 1) * params.limit;

    const countResult = await this.pool.query<{ count: string }>(
      `SELECT COUNT(DISTINCT u.id) AS count
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ${whereClause}`,
      values
    );

    values.push(params.limit, offset);
    const { rows } = await this.pool.query(
      `SELECT u.id, u.email, u.usn_or_employee_id, u.status, u.is_verified, u.created_at,
              p.full_name, p.department, p.phone, p.semester, p.address,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       ${whereClause}
       GROUP BY u.id, p.user_id
       ORDER BY u.created_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    return {
      users: rows.map((r) => this.mapRow(r)),
      total: Number(countResult.rows[0]?.count || 0),
    };
  }

  async createUser(
    client: PoolClient,
    input: {
      email: string;
      passwordHash: string;
      usnOrEmployeeId?: string;
      fullName: string;
      department?: string;
      phone?: string;
      semester?: number;
      role: UserRole;
      isVerified: boolean;
    }
  ): Promise<string> {
    const userRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, usn_or_employee_id, status, is_verified)
       VALUES ($1, $2, $3, 'ACTIVE', $4)
       RETURNING id`,
      [input.email.toLowerCase(), input.passwordHash, input.usnOrEmployeeId || null, input.isVerified]
    );
    const userId = userRes.rows[0].id;

    await client.query(
      `INSERT INTO user_profiles (user_id, full_name, department, phone, semester)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, input.fullName, input.department || null, input.phone || null, input.semester || null]
    );

    await client.query(
      `INSERT INTO user_roles (user_id, role_id)
       SELECT $1, id FROM roles WHERE name = $2`,
      [userId, input.role]
    );

    return userId;
  }

  async updateProfile(
    userId: string,
    updates: { fullName?: string; department?: string; phone?: string; semester?: number; address?: string }
  ): Promise<void> {
    await this.pool.query(
      `UPDATE user_profiles
       SET full_name = COALESCE($2, full_name),
           department = COALESCE($3, department),
           phone = COALESCE($4, phone),
           semester = COALESCE($5, semester),
           address = COALESCE($6, address),
           updated_at = NOW()
       WHERE user_id = $1`,
      [
        userId,
        updates.fullName ?? null,
        updates.department ?? null,
        updates.phone ?? null,
        updates.semester ?? null,
        updates.address ?? null,
      ]
    );
  }

  async updateStatus(userId: string, status: AccountStatus): Promise<void> {
    await this.pool.query(
      `UPDATE users SET status = $2, updated_at = NOW() WHERE id = $1`,
      [userId, status]
    );
  }

  async saveRefreshToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt]
    );
  }

  async findRefreshToken(tokenHash: string) {
    const { rows } = await this.pool.query<{
      id: string;
      user_id: string;
      expires_at: Date;
      revoked_at: Date | null;
    }>(`SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1`, [
      tokenHash,
    ]);
    return rows[0] || null;
  }

  async revokeRefreshToken(tokenHash: string): Promise<void> {
    await this.pool.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash]
    );
  }

  async revokeAllUserRefreshTokens(userId: string): Promise<void> {
    await this.pool.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId]
    );
  }

  async insertAuditLog(
    client: PoolClient | Pool,
    input: {
      userId?: string;
      actorId?: string;
      action: string;
      metadata?: Record<string, unknown>;
      correlationId?: string;
    }
  ): Promise<void> {
    await client.query(
      `INSERT INTO audit_logs (user_id, actor_id, action, metadata, correlation_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        input.userId || null,
        input.actorId || null,
        input.action,
        JSON.stringify(input.metadata || {}),
        input.correlationId || null,
      ]
    );
  }

  async getStats(): Promise<{ totalUsers: number; byRole: Record<string, number> }> {
    const totalRes = await this.pool.query<{ count: string }>(`SELECT COUNT(*) AS count FROM users`);
    const roleRes = await this.pool.query<{ name: string; count: string }>(
      `SELECT r.name, COUNT(ur.user_id) AS count
       FROM roles r
       LEFT JOIN user_roles ur ON ur.role_id = r.id
       GROUP BY r.name`
    );

    const byRole: Record<string, number> = {};
    for (const row of roleRes.rows) {
      byRole[row.name] = Number(row.count);
    }

    return {
      totalUsers: Number(totalRes.rows[0]?.count || 0),
      byRole,
    };
  }

  private mapRow(row: Record<string, unknown>): UserWithProfile {
    return {
      id: row.id as string,
      email: row.email as string,
      usnOrEmployeeId: (row.usn_or_employee_id as string) || null,
      status: row.status as AccountStatus,
      isVerified: Boolean(row.is_verified),
      fullName: (row.full_name as string) || '',
      department: (row.department as string) || null,
      phone: (row.phone as string) || null,
      semester: (row.semester as number) || null,
      address: (row.address as string) || null,
      roles: (row.roles as UserRole[]) || [],
      createdAt: row.created_at as Date,
    };
  }
}
