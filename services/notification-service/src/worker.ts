import { createLogger } from '@college-library/logger';
import {
  createKafkaClient,
  createPgPool,
  KafkaConsumerWrapper,
  KafkaProducerWrapper,
  setupGracefulShutdown,
} from '@college-library/common-utils';
import { KAFKA_TOPICS } from '@college-library/event-schemas';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { NotificationRepository } from './repositories/notificationRepository';
import { EmailSender } from './services/emailSender';
import { NotificationService } from './services/notificationService';

async function bootstrapWorker() {
  const logger = createLogger('notification-worker');
  const pool = createPgPool(config.databaseUrl, logger);

  await runMigrations(pool, logger);

  const repo = new NotificationRepository(pool);
  const emailSender = new EmailSender(logger);
  const notificationService = new NotificationService(repo, emailSender, logger);

  const kafka = createKafkaClient('notification-worker', logger);
  const dlqProducer = new KafkaProducerWrapper(kafka, logger);
  await dlqProducer.connect();

  const consumer = new KafkaConsumerWrapper(kafka, logger, {
    groupId: 'notification-worker-group',
    topics: [
      KAFKA_TOPICS.USER_REGISTERED,
      KAFKA_TOPICS.BOOK_ISSUED,
      KAFKA_TOPICS.BOOK_RETURNED,
      KAFKA_TOPICS.RESERVATION_READY,
      KAFKA_TOPICS.RESERVATION_EXPIRED,
      KAFKA_TOPICS.FINE_GENERATED,
      KAFKA_TOPICS.PAYMENT_COMPLETED,
      KAFKA_TOPICS.NOTIFICATION_REQUESTED,
    ],
    pool,
    dlqProducer,
    onEvent: async (topic, event) => {
      await notificationService.handleDomainEvent(topic, event);
    },
  });

  await consumer.start();

  const retryTimer = setInterval(() => {
    void notificationService.retryFailedEmails().catch((err) => {
      logger.error('Failed email retry sweep error', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    });
  }, 30000);

  logger.info('Notification Background Worker running');

  setupGracefulShutdown(logger, null, [
    () => clearInterval(retryTimer),
    () => consumer.stop(),
    () => dlqProducer.disconnect(),
    () => pool.end(),
  ]);
}

bootstrapWorker().catch((err) => {
  console.error('Failed to start Notification Worker', err);
  process.exit(1);
});
