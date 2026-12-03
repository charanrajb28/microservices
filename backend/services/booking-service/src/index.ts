import { createLogger } from '@college-library/logger';
import {
  createKafkaClient,
  createPgPool,
  KafkaConsumerWrapper,
  KafkaProducerWrapper,
  OutboxRelay,
  setupGracefulShutdown,
} from '@college-library/common-utils';
import { KAFKA_TOPICS, PaymentResultPayload } from '@college-library/event-schemas';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('booking-service');
  const pool = createPgPool(config.databaseUrl, logger);

  await runMigrations(pool, logger);

  const kafka = createKafkaClient('booking-service', logger);
  const producer = new KafkaProducerWrapper(kafka, logger);
  await producer.connect();

  const outboxRelay = new OutboxRelay(pool, producer, logger);
  outboxRelay.start();

  const { app, bookingService } = createApp(pool);

  const consumer = new KafkaConsumerWrapper(kafka, logger, {
    groupId: 'booking-service-group',
    topics: [KAFKA_TOPICS.PAYMENT_SUCCEEDED, KAFKA_TOPICS.PAYMENT_FAILED],
    pool,
    dlqProducer: producer,
    onEvent: async (topic, event) => {
      const p = event.payload as PaymentResultPayload;
      if (topic === KAFKA_TOPICS.PAYMENT_SUCCEEDED) {
        await bookingService.confirmBooking(p.bookingId, event.correlationId);
      } else if (topic === KAFKA_TOPICS.PAYMENT_FAILED) {
        await bookingService.cancelBookingOnFailure(
          p.bookingId,
          p.reason || 'Payment failed',
          event.correlationId
        );
      }
    },
  });

  consumer.start().catch((err) => {
    logger.warn('Booking Kafka consumer failed to start (check Kafka connectivity)', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  });

  const server = app.listen(config.port, () => {
    logger.info(`Booking Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => outboxRelay.stop(),
    () => consumer.stop(),
    () => producer.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Booking Service', err);
  process.exit(1);
});
