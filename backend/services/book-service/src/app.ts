import express from 'express';
import { Pool } from 'pg';
import { createLogger, requestLoggerMiddleware } from '@college-library/logger';
import {
  checkPgHealth,
  correlationIdMiddleware,
  errorHandlerMiddleware,
  extractGatewayUserMiddleware,
  requireInternalSecret,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { BookRepository } from './repositories/bookRepository';
import { BookService } from './services/bookService';
import { createBookRouter } from './routes/bookRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('book-service');
  const app = express();

  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'book-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    const valkeyOk = await valkey.ping();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'book-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  const repo = new BookRepository(pool);
  const bookService = new BookService(pool, repo, valkey);

  app.use('/books', createBookRouter(bookService, repo));
  app.use(errorHandlerMiddleware(logger));

  return { app, logger };
}
