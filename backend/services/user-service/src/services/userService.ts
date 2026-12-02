import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  ValkeyClientWrapper,
  createDomainEvent,
  insertOutboxEvent,
  withTransaction,
} from '@college-library/common-utils';
import { KAFKA_TOPICS, UserRegisteredPayload } from '@college-library/event-schemas';
import { AccountStatus, JwtPayload, UserRole } from '@college-library/shared-types';
import { config } from '../config';
import { UserRepository, UserWithProfile } from '../repositories/userRepository';
import { verifyCollegeMemberWithErp } from './erpVerification';

export class UserService {
  constructor(
    private readonly pool: Pool,
    private readonly repo: UserRepository,
    private readonly valkey: ValkeyClientWrapper
  ) {}

  async registerMember(
    input: {
      email: string;
      password: string;
      fullName: string;
      usnOrEmployeeId: string;
      role: UserRole.STUDENT | UserRole.FACULTY;
      department?: string;
      phone?: string;
      semester?: number;
    },
    correlationId?: string
  ) {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const erpResult = await verifyCollegeMemberWithErp(input.usnOrEmployeeId, input.role);
    if (!erpResult.verified) {
      throw new ValidationError(erpResult.reason || 'College ID verification failed');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const userId = await withTransaction(this.pool, async (client) => {
      const id = await this.repo.createUser(client, {
        email: input.email,
        passwordHash,
        usnOrEmployeeId: input.usnOrEmployeeId.toUpperCase(),
        fullName: input.fullName,
        department: input.department || erpResult.department,
        phone: input.phone,
        semester: input.semester,
        role: input.role,
        isVerified: erpResult.verified,
      });

      await this.repo.insertAuditLog(client, {
        userId: id,
        actorId: id,
        action: 'USER_REGISTERED',
        metadata: { role: input.role },
        correlationId,
      });

      const event = createDomainEvent<UserRegisteredPayload>(
        'USER_REGISTERED',
        'user-service',
        {
          userId: id,
          email: input.email.toLowerCase(),
          fullName: input.fullName,
          role: input.role,
          usnOrEmployeeId: input.usnOrEmployeeId.toUpperCase(),
          department: input.department,
        },
        correlationId
      );

      await insertOutboxEvent(client, KAFKA_TOPICS.USER_REGISTERED, event, id);
      return id;
    });

    const user = await this.repo.findById(userId);
    if (!user) throw new NotFoundError('User not found after creation');

    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async createStaffAccount(
    input: {
      email: string;
      password: string;
      fullName: string;
      role: UserRole;
      usnOrEmployeeId?: string;
      department?: string;
      phone?: string;
      semester?: number;
    },
    actorId: string,
    correlationId?: string
  ) {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = await withTransaction(this.pool, async (client) => {
      const id = await this.repo.createUser(client, {
        email: input.email,
        passwordHash,
        usnOrEmployeeId: input.usnOrEmployeeId?.trim() ? input.usnOrEmployeeId.trim().toUpperCase() : undefined,
        fullName: input.fullName,
        department: input.department,
        phone: input.phone,
        semester: input.semester,
        role: input.role,
        isVerified: true,
      });

      await this.repo.insertAuditLog(client, {
        userId: id,
        actorId,
        action: 'USER_ACCOUNT_CREATED_BY_ADMIN',
        metadata: { role: input.role },
        correlationId,
      });
      return id;
    });

    return this.repo.findById(userId);
  }

  async login(email: string, password: string, correlationId?: string) {
    const userRow = await this.repo.findByEmail(email);
    if (!userRow) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (userRow.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedError(`Account is ${userRow.status.toLowerCase()}`);
    }

    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = await this.repo.findById(userRow.id);
    if (!user) {
      throw new UnauthorizedError('User profile not found');
    }

    await this.repo.insertAuditLog(this.pool, {
      userId: user.id,
      actorId: user.id,
      action: 'USER_LOGGED_IN',
      correlationId,
    });

    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async refreshAccessToken(refreshToken: string) {
    let payload: { sub: string; type?: string };
    try {
      payload = jwt.verify(refreshToken, config.jwtRefreshSecret) as { sub: string; type?: string };
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.repo.findRefreshToken(tokenHash);
    if (!stored || stored.revoked_at || new Date(stored.expires_at) <= new Date()) {
      throw new UnauthorizedError('Refresh token has been revoked or expired');
    }

    const user = await this.repo.findById(payload.sub);
    if (!user || user.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedError('User is inactive or not found');
    }

    await this.repo.revokeRefreshToken(tokenHash);
    const tokens = await this.issueTokens(user);
    return { user, ...tokens };
  }

  async logout(refreshToken?: string, userId?: string): Promise<void> {
    if (refreshToken) {
      await this.repo.revokeRefreshToken(this.hashToken(refreshToken));
    } else if (userId) {
      await this.repo.revokeAllUserRefreshTokens(userId);
    }
  }

  async getUserById(userId: string): Promise<UserWithProfile> {
    const cacheKey = `user:${userId}`;
    const cached = await this.valkey.getJson<UserWithProfile>(cacheKey);
    if (cached) return cached;

    const user = await this.repo.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    await this.valkey.setJson(cacheKey, user, 300);
    return user;
  }

  async getUserByUsn(usn: string): Promise<UserWithProfile> {
    const user = await this.repo.findByUsnOrEmployeeId(usn);
    if (!user) throw new NotFoundError('User not found with that college ID / USN');
    return user;
  }

  async updateProfile(
    userId: string,
    updates: { fullName?: string; department?: string; phone?: string; semester?: number; address?: string }
  ) {
    const existing = await this.repo.findById(userId);
    if (!existing) throw new NotFoundError('User not found');

    await this.repo.updateProfile(userId, updates);
    await this.valkey.del(`user:${userId}`);
    return this.repo.findById(userId);
  }

  async updateUserStatus(userId: string, status: AccountStatus, actorId: string, correlationId?: string) {
    const existing = await this.repo.findById(userId);
    if (!existing) throw new NotFoundError('User not found');

    await this.repo.updateStatus(userId, status);
    if (status !== AccountStatus.ACTIVE) {
      await this.repo.revokeAllUserRefreshTokens(userId);
    }
    await this.valkey.del(`user:${userId}`);

    await this.repo.insertAuditLog(this.pool, {
      userId,
      actorId,
      action: 'USER_STATUS_UPDATED',
      metadata: { status },
      correlationId,
    });

    return this.repo.findById(userId);
  }

  private async issueTokens(user: UserWithProfile) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles: user.roles,
      usnOrEmployeeId: user.usnOrEmployeeId || undefined,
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
    await this.repo.saveRefreshToken(user.id, this.hashToken(refreshToken), expiresAt);

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
