import { createLogger } from '@college-library/logger';
import {
  createKafkaClient,
  createPgPool,
  KafkaConsumerWrapper,
  KafkaProducerWrapper,
  OutboxRelay,
  setupGracefulShutdown,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { BookReturnedPayload, KAFKA_TOPICS } from '@college-library/event-schemas';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('reservation-service');
  const pool = createPgPool(config.databaseUrl, logger);
  const valkey = new ValkeyClientWrapper(logger);

  await runMigrations(pool, logger);
  await valkey.connect();

  const kafka = createKafkaClient('reservation-service', logger);
  const producer = new KafkaProducerWrapper(kafka, logger);
  await producer.connect();

  const outboxRelay = new OutboxRelay(pool, producer, logger);
  outboxRelay.start();

  const { app, reservationService } = createApp(pool, valkey);

  const consumer = new KafkaConsumerWrapper(kafka, logger, {
    groupId: 'reservation-service-group',
    topics: [KAFKA_TOPICS.BOOK_RETURNED],
    pool,
    dlqProducer: producer,
    onEvent: async (topic, event) => {
      if (topic === KAFKA_TOPICS.BOOK_RETURNED) {
        await reservationService.handleBookReturned(
          event.payload as BookReturnedPayload,
          event.correlationId
        );
      }
    },
  });

  consumer.start().catch((err) => {
    logger.warn('Reservation Kafka consumer failed to start (check Kafka connectivity)', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  });

  const expiryTimer = setInterval(() => {
    void reservationService.processExpiredReservations().catch((err) => {
      logger.error('Reservation expiry sweep failed', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    });
  }, 60000);

  const server = app.listen(config.port, () => {
    logger.info(`Reservation Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => clearInterval(expiryTimer),
    () => outboxRelay.stop(),
    () => consumer.stop(),
    () => producer.disconnect(),
    () => valkey.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Reservation Service', err);
  process.exit(1);
});
