import { createLogger } from '@college-library/logger';
import {
  createKafkaClient,
  createPgPool,
  KafkaConsumerWrapper,
  KafkaProducerWrapper,
  OutboxRelay,
  setupGracefulShutdown,
} from '@college-library/common-utils';
import { BookingCreatedPayload, KAFKA_TOPICS } from '@college-library/event-schemas';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('payment-service');
  const pool = createPgPool(config.databaseUrl, logger);

  await runMigrations(pool, logger);

  const kafka = createKafkaClient('payment-service', logger);
  const producer = new KafkaProducerWrapper(kafka, logger);
  await producer.connect();

  const outboxRelay = new OutboxRelay(pool, producer, logger);
  outboxRelay.start();

  const { app, paymentService } = createApp(pool);

  const consumer = new KafkaConsumerWrapper(kafka, logger, {
    groupId: 'payment-service-group',
    topics: [KAFKA_TOPICS.BOOKING_CREATED],
    pool,
    dlqProducer: producer,
    onEvent: async (topic, event) => {
      if (topic === KAFKA_TOPICS.BOOKING_CREATED) {
        await paymentService.processBookingPayment(
          event.payload as BookingCreatedPayload,
          event.correlationId
        );
      }
    },
  });

  consumer.start().catch((err) => {
    logger.warn('Payment Kafka consumer failed to start (check Kafka connectivity)', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  });

  const server = app.listen(config.port, () => {
    logger.info(`Payment Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => outboxRelay.stop(),
    () => consumer.stop(),
    () => producer.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Payment Service', err);
  process.exit(1);
});
