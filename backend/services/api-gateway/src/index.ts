import { setupGracefulShutdown } from '@college-library/common-utils';
import { config } from './config';
import { createApp } from './app';

async function bootstrap() {
  const { app, logger, valkeyClient } = createApp();
  await valkeyClient.connect();

  const server = app.listen(config.port, () => {
    logger.info(`API Gateway listening on port ${config.port}`);
  });

  setupGracefulShutdown(logger, server, [
    async () => {
      await valkeyClient.disconnect();
    },
  ]);
}

bootstrap().catch((err) => {
  console.error('Failed to start API Gateway', err);
  process.exit(1);
});
