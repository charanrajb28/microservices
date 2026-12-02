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
  const logger = createLogger('fine-service');
  const pool = createPgPool(config.databaseUrl, logger);
  const valkey = new ValkeyClientWrapper(logger);

  await runMigrations(pool, logger);
  await valkey.connect();

  const kafka = createKafkaClient('fine-service', logger);
  const producer = new KafkaProducerWrapper(kafka, logger);
  await producer.connect();

  const outboxRelay = new OutboxRelay(pool, producer, logger);
  outboxRelay.start();

  const { app, fineService } = createApp(pool, valkey);

  const consumer = new KafkaConsumerWrapper(kafka, logger, {
    groupId: 'fine-service-group',
    topics: [KAFKA_TOPICS.BOOK_RETURNED],
    pool,
    dlqProducer: producer,
    onEvent: async (topic, event) => {
      if (topic === KAFKA_TOPICS.BOOK_RETURNED) {
        await fineService.handleBookReturned(
          event.payload as BookReturnedPayload,
          event.correlationId
        );
      }
    },
  });

  consumer.start().catch((err) => {
    logger.warn('Fine Kafka consumer failed to start (check Kafka connectivity)', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  });

  const server = app.listen(config.port, () => {
    logger.info(`Fine Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => outboxRelay.stop(),
    () => consumer.stop(),
    () => producer.disconnect(),
    () => valkey.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Fine Service', err);
  process.exit(1);
});
