import { Pool } from 'pg';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
  createDomainEvent,
  insertOutboxEvent,
  withTransaction,
} from '@college-library/common-utils';
import {
  BookReturnedPayload,
  FineGeneratedPayload,
  KAFKA_TOPICS,
  PaymentCompletedPayload,
} from '@college-library/event-schemas';
import { FineStatus, UserRole } from '@college-library/shared-types';
import { FineRepository } from '../repositories/fineRepository';

export class FineService {
  constructor(
    private readonly pool: Pool,
    private readonly repo: FineRepository
  ) {}

  async handleBookReturned(payload: BookReturnedPayload, correlationId?: string): Promise<void> {
    if (!payload.overdueDays || payload.overdueDays <= 0) return;

    const existing = await this.repo.findByBorrowingId(payload.borrowingId);
    if (existing) return;

    const policy = await this.repo.getActivePolicy();
    const chargeableDays = Math.max(0, payload.overdueDays - policy.graceDays);
    if (chargeableDays <= 0) return;

    const calculatedAmount = Math.min(policy.maxFineCap, chargeableDays * policy.dailyRate);
    if (calculatedAmount <= 0) return;

    await withTransaction(this.pool, async (client) => {
      const fine = await this.repo.createFine(client, {
        borrowingId: payload.borrowingId,
        userId: payload.userId,
        userEmail: payload.userEmail,
        bookTitle: payload.bookTitle,
        accessionNumber: payload.accessionNumber,
        overdueDays: payload.overdueDays,
        amount: calculatedAmount,
        currency: policy.currency,
      });

      const event = createDomainEvent<FineGeneratedPayload>(
        'FINE_GENERATED',
        'fine-service',
        {
          fineId: fine.id,
          borrowingId: fine.borrowingId,
          userId: fine.userId,
          userEmail: fine.userEmail || undefined,
          amount: fine.amount,
          currency: fine.currency,
          overdueDays: fine.overdueDays,
        },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.FINE_GENERATED, event, fine.id);
    });
  }

  async payFine(
    fineId: string,
    actorId: string,
    actorRoles: UserRole[],
    input: { method: string; transactionRef?: string },
    correlationId?: string
  ) {
    const fine = await this.repo.findById(fineId);
    if (!fine) throw new NotFoundError('Fine not found');

    const isStaff =
      actorRoles.includes(UserRole.LIBRARIAN) || actorRoles.includes(UserRole.ADMIN);
    if (!isStaff && fine.userId !== actorId) {
      throw new ForbiddenError('You can only pay your own fines');
    }

    if (fine.status !== FineStatus.PENDING) {
      throw new ValidationError(`Fine is already ${fine.status}`);
    }

    return withTransaction(this.pool, async (client) => {
      const result = await this.repo.recordPayment(client, {
        fineId: fine.id,
        userId: fine.userId,
        amount: fine.amount,
        method: input.method,
        transactionRef: input.transactionRef,
        recordedBy: actorId,
      });

      const event = createDomainEvent<PaymentCompletedPayload>(
        'PAYMENT_COMPLETED',
        'fine-service',
        {
          paymentId: result.payment.id as string,
          fineId: fine.id,
          userId: fine.userId,
          amount: fine.amount,
          method: input.method,
          paidAt: new Date().toISOString(),
        },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.PAYMENT_COMPLETED, event, fine.id);
      return result;
    });
  }

  async waiveFine(fineId: string, actorId: string, reason: string) {
    const fine = await this.repo.findById(fineId);
    if (!fine) throw new NotFoundError('Fine not found');
    if (fine.status !== FineStatus.PENDING) {
      throw new ValidationError(`Fine is already ${fine.status}`);
    }
    return this.repo.waiveFine(fineId, actorId, reason);
  }
}
