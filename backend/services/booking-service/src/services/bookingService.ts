import crypto from 'crypto';
import { Pool } from 'pg';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceHttpClient,
  createDomainEvent,
  insertOutboxEvent,
  withTransaction,
} from '@college-library/common-utils';
import {
  BookingCancelledPayload,
  BookingConfirmedPayload,
  BookingCreatedPayload,
  KAFKA_TOPICS,
} from '@college-library/event-schemas';
import { BookingStatus, UserRole } from '@college-library/shared-types';

export interface BookingDto {
  id: string;
  userId: string;
  userEmail: string;
  showId: string;
  showTitle: string;
  seatIds: string[];
  seatLabels: string[];
  totalAmount: number;
  currency: string;
  status: BookingStatus;
  ticketCode: string | null;
  qrPayload: string | null;
  failureReason: string | null;
  createdAt: string;
}

interface VerifyLockResponse {
  showId: string;
  showTitle: string;
  currency: string;
  totalAmount: number;
  seatIds: string[];
  seatLabels: string[];
}

export class BookingService {
  constructor(
    private readonly pool: Pool,
    private readonly eventClient: ServiceHttpClient
  ) {}

  private mapRow(row: Record<string, unknown>): BookingDto {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      userEmail: String(row.user_email),
      showId: String(row.show_id),
      showTitle: String(row.show_title),
      seatIds: (row.seat_ids as string[]) || [],
      seatLabels: (row.seat_labels as string[]) || [],
      totalAmount: Number(row.total_amount),
      currency: String(row.currency),
      status: row.status as BookingStatus,
      ticketCode: row.ticket_code ? String(row.ticket_code) : null,
      qrPayload: row.qr_payload ? String(row.qr_payload) : null,
      failureReason: row.failure_reason ? String(row.failure_reason) : null,
      createdAt: String(row.created_at),
    };
  }

  async createBooking(
    input: {
      showId: string;
      seatIds: string[];
      simulateOutcome?: 'SUCCESS' | 'FAIL';
      paymentVerified?: boolean;
    },
    user: { sub: string; email: string },
    correlationId?: string
  ): Promise<BookingDto> {
    const verifiedRes = await this.eventClient.request<{ data: VerifyLockResponse }>(
      'POST',
      `/events/${input.showId}/verify-lock`,
      {
        body: { userId: user.sub, seatIds: input.seatIds },
        correlationId,
      }
    );
    const verified = verifiedRes.data;

    const bookingId = await withTransaction(this.pool, async (client) => {
      const res = await client.query<{ id: string }>(
        `INSERT INTO bookings (user_id, user_email, show_id, show_title, seat_ids, seat_labels, total_amount, currency, status)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9)
         RETURNING id`,
        [
          user.sub,
          user.email,
          verified.showId,
          verified.showTitle,
          JSON.stringify(verified.seatIds),
          JSON.stringify(verified.seatLabels),
          verified.totalAmount,
          verified.currency,
          BookingStatus.PENDING,
        ]
      );
      const id = res.rows[0].id;

      const event = createDomainEvent<BookingCreatedPayload>(
        KAFKA_TOPICS.BOOKING_CREATED,
        'booking-service',
        {
          bookingId: id,
          userId: user.sub,
          userEmail: user.email,
          showId: verified.showId,
          showTitle: verified.showTitle,
          seatIds: verified.seatIds,
          seatLabels: verified.seatLabels,
          amount: verified.totalAmount,
          currency: verified.currency,
          simulateOutcome: input.simulateOutcome,
        },
        correlationId
      );

      await insertOutboxEvent(client, KAFKA_TOPICS.BOOKING_CREATED, event, id);
      return id;
    });

    if (input.paymentVerified && input.simulateOutcome !== 'FAIL') {
      await this.confirmBooking(bookingId, correlationId);
      await this.eventClient.request('POST', `/events/${verified.showId}/confirm-seats`, {
        body: { userId: user.sub, seatIds: verified.seatIds },
        correlationId,
      });
    }

    return this.getBookingById(bookingId, user.sub, [UserRole.CUSTOMER]);
  }

  async confirmBooking(bookingId: string, correlationId?: string): Promise<void> {
    await withTransaction(this.pool, async (client) => {
      const existing = await client.query<Record<string, unknown>>(
        'SELECT * FROM bookings WHERE id = $1 FOR UPDATE',
        [bookingId]
      );
      if (existing.rows.length === 0) return;

      const row = existing.rows[0];
      if (row.status === BookingStatus.CONFIRMED) return;

      const ticketCode = `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const qrPayload = JSON.stringify({
        ticketCode,
        bookingId,
        showId: row.show_id,
        showTitle: row.show_title,
        seats: row.seat_labels,
        holder: row.user_email,
        issuedAt: new Date().toISOString(),
      });

      await client.query(
        `UPDATE bookings
         SET status = $1, ticket_code = $2, qr_payload = $3, updated_at = NOW()
         WHERE id = $4`,
        [BookingStatus.CONFIRMED, ticketCode, qrPayload, bookingId]
      );

      const event = createDomainEvent<BookingConfirmedPayload>(
        KAFKA_TOPICS.BOOKING_CONFIRMED,
        'booking-service',
        {
          bookingId,
          userId: String(row.user_id),
          showId: String(row.show_id),
          seatIds: (row.seat_ids as string[]) || [],
          ticketCode,
        },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.BOOKING_CONFIRMED, event, bookingId);
    });
  }

  async cancelBookingOnFailure(bookingId: string, reason: string, correlationId?: string): Promise<void> {
    await withTransaction(this.pool, async (client) => {
      const existing = await client.query<Record<string, unknown>>(
        'SELECT * FROM bookings WHERE id = $1 FOR UPDATE',
        [bookingId]
      );
      if (existing.rows.length === 0) return;

      const row = existing.rows[0];
      if (row.status === BookingStatus.CANCELLED) return;

      await client.query(
        `UPDATE bookings
         SET status = $1, failure_reason = $2, updated_at = NOW()
         WHERE id = $3`,
        [BookingStatus.CANCELLED, reason, bookingId]
      );

      const event = createDomainEvent<BookingCancelledPayload>(
        KAFKA_TOPICS.BOOKING_CANCELLED,
        'booking-service',
        {
          bookingId,
          userId: String(row.user_id),
          showId: String(row.show_id),
          seatIds: (row.seat_ids as string[]) || [],
          reason,
        },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.BOOKING_CANCELLED, event, bookingId);
    });
  }

  async cancelByUser(bookingId: string, userId: string, roles: UserRole[], correlationId?: string) {
    const booking = await this.getBookingById(bookingId, userId, roles);
    if (booking.status === BookingStatus.CANCELLED) {
      throw new ConflictError('Booking is already cancelled');
    }
    await this.cancelBookingOnFailure(bookingId, 'Cancelled by user', correlationId);
    return this.getBookingById(bookingId, userId, roles);
  }

  async getBookingById(bookingId: string, userId: string, roles: UserRole[]): Promise<BookingDto> {
    const res = await this.pool.query<Record<string, unknown>>(
      'SELECT * FROM bookings WHERE id = $1',
      [bookingId]
    );
    if (res.rows.length === 0) {
      throw new NotFoundError('Booking not found');
    }
    const booking = this.mapRow(res.rows[0]);
    if (booking.userId !== userId && !roles.includes(UserRole.ADMIN)) {
      throw new ForbiddenError('Cannot access another user booking');
    }
    return booking;
  }

  async getMyBookings(userId: string, limit = 25): Promise<BookingDto[]> {
    const res = await this.pool.query<Record<string, unknown>>(
      'SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
      [userId, limit]
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async listAllBookings(limit = 50): Promise<BookingDto[]> {
    const res = await this.pool.query<Record<string, unknown>>(
      'SELECT * FROM bookings ORDER BY created_at DESC LIMIT $1',
      [limit]
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async getStats() {
    const res = await this.pool.query<{
      total: string;
      confirmed: string;
      pending: string;
      cancelled: string;
      revenue: string;
    }>(
      `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE status = 'CONFIRMED')::text AS confirmed,
              COUNT(*) FILTER (WHERE status = 'PENDING')::text AS pending,
              COUNT(*) FILTER (WHERE status = 'CANCELLED')::text AS cancelled,
              COALESCE(SUM(total_amount) FILTER (WHERE status = 'CONFIRMED'), 0)::text AS revenue
       FROM bookings`
    );
    const r = res.rows[0];
    return {
      totalBookings: Number(r?.total || 0),
      confirmedBookings: Number(r?.confirmed || 0),
      pendingBookings: Number(r?.pending || 0),
      cancelledBookings: Number(r?.cancelled || 0),
      totalRevenue: Number(r?.revenue || 0),
    };
  }
}
