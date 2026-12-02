export const KAFKA_TOPICS = {
  USER_REGISTERED: 'user.registered',
  BOOK_CREATED: 'book.created',
  BOOK_UPDATED: 'book.updated',
  BOOK_ISSUED: 'book.issued',
  BOOK_RETURNED: 'book.returned',
  BOOK_RESERVED: 'book.reserved',
  RESERVATION_READY: 'reservation.ready',
  RESERVATION_EXPIRED: 'reservation.expired',
  FINE_GENERATED: 'fine.generated',
  PAYMENT_COMPLETED: 'payment.completed',
  NOTIFICATION_REQUESTED: 'notification.requested',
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

export interface UserRegisteredPayload {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  usnOrEmployeeId?: string;
  department?: string;
}

export interface BookCreatedPayload {
  bookId: string;
  title: string;
  isbn: string;
  authorNames: string[];
  categoryName: string;
}

export interface BookUpdatedPayload {
  bookId: string;
  title?: string;
  availableCopies?: number;
  totalCopies?: number;
}

export interface BookIssuedPayload {
  borrowingId: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  bookId: string;
  bookTitle?: string;
  copyId: string;
  accessionNumber: string;
  issuedAt: string;
  dueDate: string;
}

export interface BookReturnedPayload {
  borrowingId: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  bookId: string;
  bookTitle?: string;
  copyId: string;
  accessionNumber: string;
  returnedAt: string;
  dueDate: string;
  overdueDays: number;
}

export interface BookReservedPayload {
  reservationId: string;
  userId: string;
  bookId: string;
  queuePosition: number;
}

export interface ReservationReadyPayload {
  reservationId: string;
  userId: string;
  userEmail?: string;
  bookId: string;
  bookTitle?: string;
  copyId?: string;
  expiresAt: string;
}

export interface ReservationExpiredPayload {
  reservationId: string;
  userId: string;
  bookId: string;
  copyId?: string;
}

export interface FineGeneratedPayload {
  fineId: string;
  borrowingId: string;
  userId: string;
  userEmail?: string;
  amount: number;
  currency: string;
  overdueDays: number;
}

export interface PaymentCompletedPayload {
  paymentId: string;
  fineId: string;
  userId: string;
  amount: number;
  method: string;
  paidAt: string;
}

export interface NotificationRequestedPayload {
  userId: string;
  email?: string;
  title: string;
  message: string;
  channel: 'IN_APP' | 'EMAIL' | 'BOTH';
  type: string;
  metadata?: Record<string, unknown>;
}
