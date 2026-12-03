import { createLogger } from '@college-library/logger';
import { createPgPool, setupGracefulShutdown } from '@college-library/common-utils';
import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function bootstrap() {
  const logger = createLogger('auth-service');
  const pool = createPgPool(config.databaseUrl, logger);

  await runMigrations(pool, logger);

  const { app } = createApp(pool);
  const server = app.listen(config.port, () => {
    logger.info(`Auth Service listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [() => pool.end()]);
}

bootstrap().catch((err) => {
  console.error('Failed to start Auth Service', err);
  process.exit(1);
});
