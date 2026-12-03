import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  withTransaction,
} from '@college-library/common-utils';
import { AccountStatus, JwtPayload, UserRole } from '@college-library/shared-types';
import { config } from '../config';

export interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: string;
  roles: UserRole[];
  createdAt: string;
}

export class AuthService {
  constructor(private readonly pool: Pool) {}

  async registerCustomer(input: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) {
    const email = input.email.toLowerCase().trim();
    const existing = await this.pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = await withTransaction(this.pool, async (client) => {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name, phone)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [email, passwordHash, input.fullName.trim(), input.phone || null]
      );
      const id = res.rows[0].id;
      await client.query(
        `INSERT INTO user_roles (user_id, role_id)
         SELECT $1, id FROM roles WHERE name = $2`,
        [id, UserRole.CUSTOMER]
      );
      return id;
    });

    const user = await this.getUserById(userId);
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async createUserWithRole(input: {
    email: string;
    password: string;
    fullName: string;
    role: UserRole;
    phone?: string;
  }): Promise<AuthUserDto> {
    const email = input.email.toLowerCase().trim();
    const existing = await this.pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = await withTransaction(this.pool, async (client) => {
      const res = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name, phone)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [email, passwordHash, input.fullName.trim(), input.phone || null]
      );
      const id = res.rows[0].id;
      await client.query(
        `INSERT INTO user_roles (user_id, role_id)
         SELECT $1, id FROM roles WHERE name = $2`,
        [id, input.role]
      );
      return id;
    });

    return this.getUserById(userId);
  }

  async login(emailRaw: string, password: string) {
    const email = emailRaw.toLowerCase().trim();
    const res = await this.pool.query<{
      id: string;
      password_hash: string;
      status: string;
    }>('SELECT id, password_hash, status FROM users WHERE email = $1', [email]);

    if (res.rows.length === 0) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const row = res.rows[0];
    if (row.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedError(`Account is ${row.status.toLowerCase()}`);
    }

    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = await this.getUserById(row.id);
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string; type?: string };
    try {
      payload = jwt.verify(refreshToken, config.jwtRefreshSecret) as { sub: string; type?: string };
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedError('Invalid token type');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.pool.query<{ revoked_at: string | null; expires_at: string }>(
      'SELECT revoked_at, expires_at FROM refresh_tokens WHERE token_hash = $1',
      [tokenHash]
    );
    if (
      stored.rows.length === 0 ||
      stored.rows[0].revoked_at ||
      new Date(stored.rows[0].expires_at) <= new Date()
    ) {
      throw new UnauthorizedError('Refresh token has been revoked or expired');
    }

    await this.pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [
      tokenHash,
    ]);

    const user = await this.getUserById(payload.sub);
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async logout(refreshToken?: string, userId?: string): Promise<void> {
    if (refreshToken) {
      await this.pool.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [
        this.hashToken(refreshToken),
      ]);
    } else if (userId) {
      await this.pool.query(
        'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL',
        [userId]
      );
    }
  }

  async getUserById(userId: string): Promise<AuthUserDto> {
    const res = await this.pool.query<{
      id: string;
      email: string;
      full_name: string;
      phone: string | null;
      status: string;
      created_at: string;
      roles: UserRole[];
    }>(
      `SELECT u.id, u.email, u.full_name, u.phone, u.status, u.created_at,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       WHERE u.id = $1
       GROUP BY u.id`,
      [userId]
    );
    if (res.rows.length === 0) {
      throw new NotFoundError('User not found');
    }
    const u = res.rows[0];
    return {
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      phone: u.phone,
      status: u.status,
      roles: u.roles,
      createdAt: u.created_at,
    };
  }

  async listUsers(limit = 50): Promise<AuthUserDto[]> {
    const res = await this.pool.query<{
      id: string;
      email: string;
      full_name: string;
      phone: string | null;
      status: string;
      created_at: string;
      roles: UserRole[];
    }>(
      `SELECT u.id, u.email, u.full_name, u.phone, u.status, u.created_at,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      phone: u.phone,
      status: u.status,
      roles: u.roles,
      createdAt: u.created_at,
    }));
  }

  async getStats() {
    const totalRes = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users');
    const byRoleRes = await this.pool.query<{ name: string; count: string }>(
      `SELECT r.name, COUNT(ur.user_id)::text AS count
       FROM roles r
       LEFT JOIN user_roles ur ON ur.role_id = r.id
       GROUP BY r.name`
    );
    const byRole: Record<string, number> = {};
    for (const row of byRoleRes.rows) {
      byRole[row.name] = Number(row.count);
    }
    return { totalUsers: Number(totalRes.rows[0]?.count || 0), byRole };
  }

  private async issueTokens(user: AuthUserDto) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles: user.roles,
    };

    const accessToken = jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'],
    });
    const refreshToken = jwt.sign(
      { sub: user.id, type: 'refresh', jti: crypto.randomUUID() },
      config.jwtRefreshSecret,
      { expiresIn: `${config.jwtRefreshExpiresInDays}d` }
    );

    const expiresAt = new Date(Date.now() + config.jwtRefreshExpiresInDays * 24 * 60 * 60 * 1000);
    await this.pool.query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, this.hashToken(refreshToken), expiresAt]
    );

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
