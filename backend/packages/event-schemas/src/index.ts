export const KAFKA_TOPICS = {
  BOOKING_CREATED: 'booking.created',
  PAYMENT_SUCCEEDED: 'payment.succeeded',
  PAYMENT_FAILED: 'payment.failed',
  BOOKING_CONFIRMED: 'booking.confirmed',
  BOOKING_CANCELLED: 'booking.cancelled',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

export const DLQ_SUFFIX = '.dlq';

export interface DomainEvent<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  eventVersion: string;
  timestamp: string;
  producer: string;
  correlationId: string;
  payload: TPayload;
}

export interface BookingCreatedPayload {
  bookingId: string;
  userId: string;
  userEmail: string;
  showId: string;
  showTitle: string;
  seatIds: string[];
  seatLabels: string[];
  amount: number;
  currency: string;
  simulateOutcome?: 'SUCCESS' | 'FAIL';
}

export interface PaymentResultPayload {
  paymentId: string;
  bookingId: string;
  userId: string;
  showId: string;
  seatIds: string[];
  amount: number;
  currency: string;
  reason?: string;
}

export interface BookingConfirmedPayload {
  bookingId: string;
  userId: string;
  showId: string;
  seatIds: string[];
  ticketCode: string;
}

export interface BookingCancelledPayload {
  bookingId: string;
  userId: string;
  showId: string;
  seatIds: string[];
  reason: string;
}
