import { createLogger } from '@college-library/logger';
import {
  createKafkaClient,
  createPgPool,
  KafkaProducerWrapper,
  OutboxRelay,
  setupGracefulShutdown,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('user-service');
  const pool = createPgPool(config.databaseUrl, logger);
  const valkey = new ValkeyClientWrapper(logger);

  await runMigrations(pool, logger);
  await valkey.connect();

  const kafka = createKafkaClient('user-service', logger);
  const producer = new KafkaProducerWrapper(kafka, logger);
  await producer.connect();

  const outboxRelay = new OutboxRelay(pool, producer, logger);
  outboxRelay.start();

  const { app } = createApp(pool, valkey);
  const server = app.listen(config.port, () => {
    logger.info(`User Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => outboxRelay.stop(),
    () => producer.disconnect(),
    () => valkey.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start User Service', err);
  process.exit(1);
});
