import {
  BookIssuedPayload,
  BookReturnedPayload,
  DomainEvent,
  FineGeneratedPayload,
  KAFKA_TOPICS,
  NotificationRequestedPayload,
  PaymentCompletedPayload,
  ReservationExpiredPayload,
  ReservationReadyPayload,
  UserRegisteredPayload,
} from '@college-library/event-schemas';
import { NotificationChannel, NotificationStatus } from '@college-library/shared-types';
import { StructuredLogger } from '@college-library/logger';
import { NotificationRepository } from '../repositories/notificationRepository';
import { EmailSender } from './emailSender';

export class NotificationService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly emailSender: EmailSender,
    private readonly logger: StructuredLogger
  ) {}

  async handleDomainEvent(topic: string, event: DomainEvent<unknown>): Promise<void> {
    switch (topic) {
      case KAFKA_TOPICS.USER_REGISTERED: {
        const p = event.payload as UserRegisteredPayload;
        await this.dispatch({
          userId: p.userId,
          email: p.email,
          title: 'Welcome to the College Library',
          message: `Hello ${p.fullName}, your ${p.role.toLowerCase()} library membership is now active.`,
          type: 'WELCOME',
          metadata: { role: p.role },
        });
        break;
      }
      case KAFKA_TOPICS.BOOK_ISSUED: {
        const p = event.payload as BookIssuedPayload;
        await this.dispatch({
          userId: p.userId,
          email: p.userEmail,
          title: 'Book Issued',
          message: `"${p.bookTitle || p.accessionNumber}" (${p.accessionNumber}) has been issued to you. Due date: ${new Date(p.dueDate).toLocaleDateString()}.`,
          type: 'BOOK_ISSUED',
          metadata: { borrowingId: p.borrowingId, accessionNumber: p.accessionNumber },
        });
        break;
      }
      case KAFKA_TOPICS.BOOK_RETURNED: {
        const p = event.payload as BookReturnedPayload;
        await this.dispatch({
          userId: p.userId,
          email: p.userEmail,
          title: 'Book Returned',
          message: `Thank you for returning "${p.bookTitle || p.accessionNumber}" (${p.accessionNumber}).${p.overdueDays > 0 ? ` Overdue by ${p.overdueDays} day(s).` : ''}`,
          type: 'BOOK_RETURNED',
          metadata: { borrowingId: p.borrowingId, overdueDays: p.overdueDays },
        });
        break;
      }
      case KAFKA_TOPICS.RESERVATION_READY: {
        const p = event.payload as ReservationReadyPayload;
        await this.dispatch({
          userId: p.userId,
          email: p.userEmail,
          title: 'Reserved Book Available',
          message: `Your reserved book "${p.bookTitle || p.bookId}" is now ready for pickup until ${new Date(p.expiresAt).toLocaleString()}.`,
          type: 'RESERVATION_READY',
          metadata: { reservationId: p.reservationId },
        });
        break;
      }
      case KAFKA_TOPICS.RESERVATION_EXPIRED: {
        const p = event.payload as ReservationExpiredPayload;
        await this.dispatch({
          userId: p.userId,
          title: 'Reservation Expired',
          message: `Your reservation hold has expired because the book was not collected in time.`,
          type: 'RESERVATION_EXPIRED',
          metadata: { reservationId: p.reservationId },
        });
        break;
      }
      case KAFKA_TOPICS.FINE_GENERATED: {
        const p = event.payload as FineGeneratedPayload;
        await this.dispatch({
          userId: p.userId,
          email: p.userEmail,
          title: 'Overdue Fine Generated',
          message: `An overdue fine of ${p.currency} ${p.amount} has been generated for ${p.overdueDays} overdue day(s).`,
          type: 'FINE_GENERATED',
          metadata: { fineId: p.fineId, amount: p.amount },
        });
        break;
      }
      case KAFKA_TOPICS.PAYMENT_COMPLETED: {
        const p = event.payload as PaymentCompletedPayload;
        await this.dispatch({
          userId: p.userId,
          title: 'Fine Payment Confirmed',
          message: `Your payment of ${p.amount} via ${p.method} has been recorded.`,
          type: 'PAYMENT_COMPLETED',
          metadata: { paymentId: p.paymentId, fineId: p.fineId },
        });
        break;
      }
      case KAFKA_TOPICS.NOTIFICATION_REQUESTED: {
        const p = event.payload as NotificationRequestedPayload;
        await this.dispatch({
          userId: p.userId,
          email: p.email,
          title: p.title,
          message: p.message,
          type: p.type,
          metadata: p.metadata,
        });
        break;
      }
      default:
        this.logger.debug('Unhandled topic in NotificationService', { topic });
    }
  }

  async dispatch(input: {
    userId: string;
    email?: string;
    title: string;
    message: string;
    type: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.repo.create({
      userId: input.userId,
      recipientEmail: input.email,
      title: input.title,
      message: input.message,
      type: input.type,
      channel: NotificationChannel.IN_APP,
      status: NotificationStatus.SENT,
      metadata: input.metadata,
    });

    if (input.email) {
      const emailRecord = await this.repo.create({
        userId: input.userId,
        recipientEmail: input.email,
        title: input.title,
        message: input.message,
        type: input.type,
        channel: NotificationChannel.EMAIL,
        status: NotificationStatus.PROCESSING,
        metadata: input.metadata,
      });

      try {
        await this.emailSender.sendEmail(input.email, input.title, input.message);
        await this.repo.updateDeliveryStatus(emailRecord.id, NotificationStatus.SENT);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await this.repo.updateDeliveryStatus(emailRecord.id, NotificationStatus.FAILED, msg);
        this.logger.warn('Email delivery failed; scheduled for retry', {
          notificationId: emailRecord.id,
          errorMessage: msg,
        });
      }
    }
  }

  async retryFailedEmails(): Promise<void> {
    const pending = await this.repo.findRetryableEmails();
    for (const n of pending) {
      if (!n.recipientEmail) continue;
      await this.repo.updateDeliveryStatus(n.id, NotificationStatus.PROCESSING);
      try {
        await this.emailSender.sendEmail(n.recipientEmail, n.title, n.message);
        await this.repo.updateDeliveryStatus(n.id, NotificationStatus.SENT);
      } catch (err) {
        await this.repo.updateDeliveryStatus(
          n.id,
          NotificationStatus.FAILED,
          err instanceof Error ? err.message : String(err)
        );
      }
    }
  }
}
