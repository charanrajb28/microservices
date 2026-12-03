import crypto from 'crypto';
import { Pool } from 'pg';
import {
  createDomainEvent,
  insertOutboxEvent,
  withTransaction,
} from '@college-library/common-utils';
import {
  BookingCreatedPayload,
  KAFKA_TOPICS,
  PaymentResultPayload,
} from '@college-library/event-schemas';
import { PaymentStatus } from '@college-library/shared-types';

export class PaymentService {
  constructor(private readonly pool: Pool) {}

  async processBookingPayment(
    payload: BookingCreatedPayload,
    correlationId?: string
  ): Promise<void> {
    await withTransaction(this.pool, async (client) => {
      const existing = await client.query<{ id: string }>(
        'SELECT id FROM payments WHERE booking_id = $1',
        [payload.bookingId]
      );
      if (existing.rows.length > 0) return;

      const shouldFail = payload.simulateOutcome === 'FAIL';
      const status = shouldFail ? PaymentStatus.FAILED : PaymentStatus.SUCCEEDED;
      const transactionRef = shouldFail ? null : `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const failureReason = shouldFail ? 'Simulated payment gateway decline' : null;

      const res = await client.query<{ id: string }>(
        `INSERT INTO payments (booking_id, user_id, show_id, amount, currency, status, transaction_ref, failure_reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          payload.bookingId,
          payload.userId,
          payload.showId,
          payload.amount,
          payload.currency,
          status,
          transactionRef,
          failureReason,
        ]
      );
      const paymentId = res.rows[0].id;

      const topic = shouldFail ? KAFKA_TOPICS.PAYMENT_FAILED : KAFKA_TOPICS.PAYMENT_SUCCEEDED;
      const event = createDomainEvent<PaymentResultPayload>(
        topic,
        'payment-service',
        {
          paymentId,
          bookingId: payload.bookingId,
          userId: payload.userId,
          showId: payload.showId,
          seatIds: payload.seatIds,
          amount: payload.amount,
          currency: payload.currency,
          reason: failureReason || undefined,
        },
        correlationId
      );

      await insertOutboxEvent(client, topic, event, payload.bookingId);
    });
  }

  async getMyPayments(userId: string, limit = 25) {
    const res = await this.pool.query(
      `SELECT id, booking_id AS "bookingId", user_id AS "userId", show_id AS "showId",
              amount::float8 AS amount, currency, status, transaction_ref AS "transactionRef",
              failure_reason AS "failureReason", created_at AS "createdAt"
       FROM payments
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return res.rows;
  }

  async listAllPayments(limit = 50) {
    const res = await this.pool.query(
      `SELECT id, booking_id AS "bookingId", user_id AS "userId", show_id AS "showId",
              amount::float8 AS amount, currency, status, transaction_ref AS "transactionRef",
              failure_reason AS "failureReason", created_at AS "createdAt"
       FROM payments
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows;
  }

  async getStats() {
    const res = await this.pool.query<{
      total: string;
      succeeded: string;
      failed: string;
      volume: string;
    }>(
      `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE status = 'SUCCEEDED')::text AS succeeded,
              COUNT(*) FILTER (WHERE status = 'FAILED')::text AS failed,
              COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCEEDED'), 0)::text AS volume
       FROM payments`
    );
    const r = res.rows[0];
    return {
      totalPayments: Number(r?.total || 0),
      succeededPayments: Number(r?.succeeded || 0),
      failedPayments: Number(r?.failed || 0),
      totalVolume: Number(r?.volume || 0),
    };
  }
}
