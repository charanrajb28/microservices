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
  BookReservedPayload,
  BookReturnedPayload,
  KAFKA_TOPICS,
  ReservationExpiredPayload,
  ReservationReadyPayload,
} from '@college-library/event-schemas';
import { CopyStatus, ReservationStatus, UserRole } from '@college-library/shared-types';
import { StructuredLogger } from '@college-library/logger';
import { config } from '../config';
import { ReservationRepository } from '../repositories/reservationRepository';

interface BookResponse {
  success: boolean;
  data: {
    id: string;
    title: string;
    availableCopies: number;
  };
}

export class ReservationService {
  constructor(
    private readonly pool: Pool,
    private readonly repo: ReservationRepository,
    private readonly valkey: ValkeyClientWrapper,
    private readonly bookClient: ServiceHttpClient,
    private readonly logger: StructuredLogger
  ) {}

  async createReservation(
    userId: string,
    userEmail: string | undefined,
    bookId: string,
    correlationId?: string
  ) {
    const lockKey = `lock:reserve:${userId}:${bookId}`;
    const lockVal = crypto.randomUUID();
    const acquired = await this.valkey.acquireLock(lockKey, lockVal, 10);
    if (!acquired) {
      throw new ConflictError('Reservation request is already in progress');
    }

    try {
      const existing = await this.repo.findActiveByUserAndBook(userId, bookId);
      if (existing) {
        throw new ConflictError('You already have an active reservation for this book');
      }

      const bookRes = await this.bookClient.get<BookResponse>(`/books/${bookId}`, correlationId);
      const book = bookRes.data;

      return await withTransaction(this.pool, async (client) => {
        const queuePosition = await this.repo.getNextQueuePosition(client, bookId);
        const created = await this.repo.createReservation(client, {
          userId,
          userEmail,
          bookId,
          bookTitle: book.title,
          queuePosition,
        });

        const event = createDomainEvent<BookReservedPayload>(
          'BOOK_RESERVED',
          'reservation-service',
          {
            reservationId: created.id,
            userId,
            bookId,
            queuePosition,
          },
          correlationId
        );
        await insertOutboxEvent(client, KAFKA_TOPICS.BOOK_RESERVED, event, created.id);
        return created;
      });
    } finally {
      await this.valkey.releaseLock(lockKey, lockVal);
    }
  }

  async cancelReservation(reservationId: string, actorId: string, actorRoles: UserRole[]) {
    const existing = await this.repo.findById(reservationId);
    if (!existing) throw new NotFoundError('Reservation not found');

    const isStaff =
      actorRoles.includes(UserRole.LIBRARIAN) || actorRoles.includes(UserRole.ADMIN);
    if (!isStaff && existing.userId !== actorId) {
      throw new ForbiddenError('You can only cancel your own reservations');
    }

    if (
      existing.status !== ReservationStatus.QUEUED &&
      existing.status !== ReservationStatus.READY
    ) {
      throw new ValidationError(`Cannot cancel reservation in status ${existing.status}`);
    }

    const updated = await this.repo.updateStatus(this.pool, reservationId, ReservationStatus.CANCELLED);

    // If a copy was held READY for this reservation, promote next or release copy
    if (existing.status === ReservationStatus.READY && existing.copyId) {
      await this.allocateCopyToNextOrRelease(existing.bookId, existing.copyId, existing.bookTitle || undefined);
    }

    return updated;
  }

  async fulfillReservation(reservationId: string) {
    const existing = await this.repo.findById(reservationId);
    if (!existing) throw new NotFoundError('Reservation not found');
    if (existing.status !== ReservationStatus.READY) {
      throw new ValidationError('Only READY reservations can be fulfilled');
    }
    return this.repo.updateStatus(this.pool, reservationId, ReservationStatus.FULFILLED);
  }

  async handleBookReturned(payload: BookReturnedPayload, correlationId?: string): Promise<void> {
    await this.allocateCopyToNextOrRelease(
      payload.bookId,
      payload.copyId,
      payload.bookTitle,
      correlationId
    );
  }

  async processExpiredReservations(): Promise<void> {
    const expiredList = await this.repo.findExpiredReady();
    for (const item of expiredList) {
      await withTransaction(this.pool, async (client) => {
        await this.repo.updateStatus(client, item.id, ReservationStatus.EXPIRED);
        const event = createDomainEvent<ReservationExpiredPayload>(
          'RESERVATION_EXPIRED',
          'reservation-service',
          {
            reservationId: item.id,
            userId: item.userId,
            bookId: item.bookId,
            copyId: item.copyId || undefined,
          }
        );
        await insertOutboxEvent(client, KAFKA_TOPICS.RESERVATION_EXPIRED, event, item.id);
      });

      if (item.copyId) {
        await this.allocateCopyToNextOrRelease(
          item.bookId,
          item.copyId,
          item.bookTitle || undefined
        );
      }
    }
  }

  private async allocateCopyToNextOrRelease(
    bookId: string,
    copyId: string,
    bookTitle?: string,
    correlationId?: string
  ): Promise<void> {
    const expiresAt = new Date(Date.now() + config.holdHours * 60 * 60 * 1000);

    const promoted = await withTransaction(this.pool, async (client) => {
      const next = await this.repo.findNextQueuedForBook(client, bookId);
      if (!next) return null;

      const ready = await this.repo.markReady(client, next.id, copyId, expiresAt);
      const event = createDomainEvent<ReservationReadyPayload>(
        'RESERVATION_READY',
        'reservation-service',
        {
          reservationId: ready.id,
          userId: ready.userId,
          userEmail: ready.userEmail || undefined,
          bookId: ready.bookId,
          bookTitle: ready.bookTitle || bookTitle,
          copyId,
          expiresAt: expiresAt.toISOString(),
        },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.RESERVATION_READY, event, ready.id);
      return ready;
    });

    try {
      await this.bookClient.patch(
        `/books/copies/${copyId}/status`,
        { status: promoted ? CopyStatus.RESERVED : CopyStatus.AVAILABLE },
        correlationId
      );
    } catch (err) {
      this.logger.warn('Failed to update copy status from reservation allocation', {
        copyId,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
