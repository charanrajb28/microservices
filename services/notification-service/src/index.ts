import { createLogger } from '@college-library/logger';
import {
  createPgPool,
  setupGracefulShutdown,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('notification-service');
  const pool = createPgPool(config.databaseUrl, logger);
  const valkey = new ValkeyClientWrapper(logger);

  await runMigrations(pool, logger);
  await valkey.connect();

  const { app } = createApp(pool, valkey);
  const server = app.listen(config.port, () => {
    logger.info(`Notification HTTP Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    () => valkey.disconnect(),
    () => pool.end(),
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Notification HTTP Service', err);
  process.exit(1);
});
