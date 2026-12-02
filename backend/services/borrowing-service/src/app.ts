import express from 'express';
import { Pool } from 'pg';
import { createLogger, requestLoggerMiddleware } from '@college-library/logger';
import {
  checkPgHealth,
  correlationIdMiddleware,
  errorHandlerMiddleware,
  extractGatewayUserMiddleware,
  requireInternalSecret,
  ServiceHttpClient,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { config } from './config';
import { BorrowingRepository } from './repositories/borrowingRepository';
import { BorrowingService } from './services/borrowingService';
import { createBorrowingRouter } from './routes/borrowingRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('borrowing-service');
  const app = express();

  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'borrowing-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    const valkeyOk = await valkey.ping();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'borrowing-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  const userClient = new ServiceHttpClient({
    baseUrl: config.userServiceUrl,
    serviceName: 'user-service',
    logger,
  });
  const bookClient = new ServiceHttpClient({
    baseUrl: config.bookServiceUrl,
    serviceName: 'book-service',
    logger,
  });

  const repo = new BorrowingRepository(pool);
  const borrowingService = new BorrowingService(
    pool,
    repo,
    valkey,
    userClient,
    bookClient,
    logger
  );

  app.use('/borrowing', createBorrowingRouter(borrowingService, repo));
  app.use(errorHandlerMiddleware(logger));

  return { app, logger };
}
