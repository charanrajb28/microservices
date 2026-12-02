import crypto from 'crypto';
import { Pool } from 'pg';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceHttpClient,
  ValidationError,
  ValkeyClientWrapper,
  createDomainEvent,
  insertOutboxEvent,
  withTransaction,
} from '@college-library/common-utils';
import {
  BookIssuedPayload,
  BookReturnedPayload,
  KAFKA_TOPICS,
} from '@college-library/event-schemas';
import { AccountStatus, CopyStatus, UserRole } from '@college-library/shared-types';
import { StructuredLogger } from '@college-library/logger';
import { BorrowingRepository } from '../repositories/borrowingRepository';

interface UserSummaryResponse {
  success: boolean;
  data: {
    id: string;
    email: string;
    fullName: string;
    department?: string | null;
    status: AccountStatus;
    roles: UserRole[];
  };
}

interface CopyResponse {
  success: boolean;
  data: {
    id: string;
    bookId: string;
    bookTitle?: string;
    accessionNumber: string;
    status: CopyStatus;
  };
}

export class BorrowingService {
  constructor(
    private readonly pool: Pool,
    private readonly repo: BorrowingRepository,
    private readonly valkey: ValkeyClientWrapper,
    private readonly userClient: ServiceHttpClient,
    private readonly bookClient: ServiceHttpClient,
    private readonly logger: StructuredLogger
  ) {}

  async issueBook(
    input: { userId?: string; usn?: string; accessionNumber: string },
    issuedBy: string,
    correlationId?: string
  ) {
    // 1. Validate user
    const userRes = input.userId
      ? await this.userClient.get<UserSummaryResponse>(`/users/${input.userId}`, correlationId)
      : await this.userClient.get<UserSummaryResponse>(
          `/users/by-usn/${encodeURIComponent(input.usn || '')}`,
          correlationId
        );

    const member = userRes.data;
    if (member.status !== AccountStatus.ACTIVE) {
      throw new ValidationError(`Member account is ${member.status.toLowerCase()}`);
    }

    // 2. Check borrowing eligibility & limits
    const primaryRole = member.roles[0] || UserRole.STUDENT;
    const policy = await this.repo.getPolicy(primaryRole);
    const activeCount = await this.repo.countActiveBorrowings(member.id);
    if (activeCount >= policy.maxBooks) {
      throw new ValidationError(
        `Borrowing limit reached (${activeCount}/${policy.maxBooks} books)`
      );
    }

    // 3. Lookup physical copy by accession number
    const copyRes = await this.bookClient.get<CopyResponse>(
      `/books/copies/accession/${encodeURIComponent(input.accessionNumber)}`,
      correlationId
    );
    const copy = copyRes.data;
    if (copy.status !== CopyStatus.AVAILABLE && copy.status !== CopyStatus.RESERVED) {
      throw new ConflictError(`Physical copy ${copy.accessionNumber} is currently ${copy.status}`);
    }

    // 4. Acquire Valkey lock to prevent concurrent issuance of the same copy
    const lockKey = `lock:copy:${copy.id}`;
    const lockVal = crypto.randomUUID();
    const acquired = await this.valkey.acquireLock(lockKey, lockVal, 15);
    if (!acquired) {
      throw new ConflictError('This book copy is currently being processed by another transaction');
    }

    try {
      // 5. Mark copy as BORROWED in Book Service
      await this.bookClient.patch(
        `/books/copies/${copy.id}/status`,
        { status: CopyStatus.BORROWED },
        correlationId
      );

      const dueDate = new Date(Date.now() + policy.loanDays * 24 * 60 * 60 * 1000);

      // 6. Create borrowing record + outbox event in single DB transaction
      try {
        const record = await withTransaction(this.pool, async (client) => {
          const created = await this.repo.createRecord(client, {
            userId: member.id,
            userEmail: member.email,
            userName: member.fullName,
            userDepartment: member.department || undefined,
            bookId: copy.bookId,
            bookTitle: copy.bookTitle,
            copyId: copy.id,
            accessionNumber: copy.accessionNumber,
            issuedBy,
            dueDate,
          });

          const event = createDomainEvent<BookIssuedPayload>(
            'BOOK_ISSUED',
            'borrowing-service',
            {
              borrowingId: created.id,
              userId: member.id,
              userEmail: member.email,
              userName: member.fullName,
              bookId: copy.bookId,
              bookTitle: copy.bookTitle,
              copyId: copy.id,
              accessionNumber: copy.accessionNumber,
              issuedAt: created.issuedAt.toISOString(),
              dueDate: created.dueDate.toISOString(),
            },
            correlationId
          );

          await insertOutboxEvent(client, KAFKA_TOPICS.BOOK_ISSUED, event, created.id);
          return created;
        });

        await this.valkey.del('borrowing:stats');
        return record;
      } catch (dbErr) {
        // Compensate Book Service status if local DB transaction fails
        try {
          await this.bookClient.patch(
            `/books/copies/${copy.id}/status`,
            { status: copy.status },
            correlationId
          );
        } catch (compErr) {
          this.logger.error('Failed to compensate copy status after borrowing DB error', {
            copyId: copy.id,
            errorMessage: compErr instanceof Error ? compErr.message : String(compErr),
          });
        }
        throw dbErr;
      }
    } finally {
      await this.valkey.releaseLock(lockKey, lockVal);
    }
  }

  async returnBook(accessionNumber: string, correlationId?: string) {
    const active = await this.repo.findActiveByAccession(accessionNumber);
    if (!active) {
      throw new NotFoundError(`No active borrowing record found for accession ${accessionNumber}`);
    }

    const returnedAt = new Date();
    const msDiff = returnedAt.getTime() - new Date(active.dueDate).getTime();
    const overdueDays = msDiff > 0 ? Math.ceil(msDiff / (1000 * 60 * 60 * 24)) : 0;

    const closed = await withTransaction(this.pool, async (client) => {
      const updated = await this.repo.closeRecord(client, active.id, returnedAt);

      const event = createDomainEvent<BookReturnedPayload>(
        'BOOK_RETURNED',
        'borrowing-service',
        {
          borrowingId: updated.id,
          userId: updated.userId,
          userEmail: updated.userEmail || undefined,
          userName: updated.userName || undefined,
          bookId: updated.bookId,
          bookTitle: updated.bookTitle || undefined,
          copyId: updated.copyId,
          accessionNumber: updated.accessionNumber,
          returnedAt: returnedAt.toISOString(),
          dueDate: updated.dueDate.toISOString(),
          overdueDays,
        },
        correlationId
      );

      await insertOutboxEvent(client, KAFKA_TOPICS.BOOK_RETURNED, event, updated.id);
      return updated;
    });

    // Update physical copy back to AVAILABLE in Book Service
    await this.bookClient.patch(
      `/books/copies/${active.copyId}/status`,
      { status: CopyStatus.AVAILABLE },
      correlationId
    );

    await this.valkey.del('borrowing:stats');
    return { record: closed, overdueDays };
  }

  async renewBook(borrowingId: string, actorId: string, actorRoles: UserRole[]) {
    const record = await this.repo.findById(borrowingId);
    if (!record) throw new NotFoundError('Borrowing record not found');

    const isStaff =
      actorRoles.includes(UserRole.LIBRARIAN) || actorRoles.includes(UserRole.ADMIN);
    if (!isStaff && record.userId !== actorId) {
      throw new ForbiddenError('You can only renew your own borrowings');
    }

    if (record.returnedAt) {
      throw new ValidationError('Cannot renew a returned book');
    }
    if (new Date(record.dueDate) < new Date()) {
      throw new ValidationError('Cannot renew an overdue book; please return it first');
    }

    const policy = await this.repo.getPolicy(actorRoles[0] || UserRole.STUDENT);
    if (record.renewalCount >= policy.maxRenewals) {
      throw new ValidationError(`Maximum renewals (${policy.maxRenewals}) reached`);
    }

    const newDueDate = new Date(
      new Date(record.dueDate).getTime() + policy.loanDays * 24 * 60 * 60 * 1000
    );
    return this.repo.renewRecord(record.id, newDueDate);
  }

  async getStats() {
    const cached = await this.valkey.getJson('borrowing:stats');
    if (cached) return cached;

    const stats = await this.repo.getStats();
    await this.valkey.setJson('borrowing:stats', stats, 60);
    return stats;
  }
}
