import { createLogger } from '@college-library/logger';
import {
  createKafkaClient,
  createPgPool,
  KafkaConsumerWrapper,
  KafkaProducerWrapper,
  setupGracefulShutdown,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import {
  BookingCancelledPayload,
  KAFKA_TOPICS,
  PaymentResultPayload,
} from '@college-library/event-schemas';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('event-service');
  const pool = createPgPool(config.databaseUrl, logger);
  const valkey = new ValkeyClientWrapper(logger);

  await runMigrations(pool, logger);
  await valkey.connect();

  const kafka = createKafkaClient('event-service', logger);
  const producer = new KafkaProducerWrapper(kafka, logger);
  await producer.connect();

  const { app, eventService } = createApp(pool, valkey);

  const consumer = new KafkaConsumerWrapper(kafka, logger, {
    groupId: 'event-service-group',
    topics: [
      KAFKA_TOPICS.PAYMENT_SUCCEEDED,
      KAFKA_TOPICS.PAYMENT_FAILED,
      KAFKA_TOPICS.BOOKING_CANCELLED,
    ],
    pool,
    dlqProducer: producer,
    onEvent: async (topic, event) => {
      if (topic === KAFKA_TOPICS.PAYMENT_SUCCEEDED) {
        const p = event.payload as PaymentResultPayload;
        await eventService.markSeatsBooked(p.showId, p.seatIds, p.userId);
      } else if (topic === KAFKA_TOPICS.PAYMENT_FAILED || topic === KAFKA_TOPICS.BOOKING_CANCELLED) {
        const p = event.payload as PaymentResultPayload | BookingCancelledPayload;
        await eventService.releaseSeatsOnFailure(p.showId, p.seatIds, p.userId);
      }
    },
  });

  consumer.start().catch((err) => {
    logger.warn('Event Kafka consumer failed to start (check Kafka connectivity)', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  });

  const server = app.listen(config.port, () => {
    logger.info(`Event Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => consumer.stop(),
    () => producer.disconnect(),
    () => valkey.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Event Service', err);
  process.exit(1);
});
