import express from 'express';
import { Pool } from 'pg';
import { createLogger, requestLoggerMiddleware } from '@college-library/logger';
import {
  checkPgHealth,
  correlationIdMiddleware,
  errorHandlerMiddleware,
  extractGatewayUserMiddleware,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { NotificationRepository } from './repositories/notificationRepository';
import { EmailSender } from './services/emailSender';
import { NotificationService } from './services/notificationService';
import { createNotificationRouter } from './routes/notificationRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('notification-service');
  const app = express();

  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(extractGatewayUserMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'notification-service',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    const valkeyOk = await valkey.ping();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'notification-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  const repo = new NotificationRepository(pool);
  const emailSender = new EmailSender(logger);
  const notificationService = new NotificationService(repo, emailSender, logger);

  app.use('/notifications', createNotificationRouter(notificationService, repo));
  app.use(errorHandlerMiddleware(logger));

  return { app, logger };
}
