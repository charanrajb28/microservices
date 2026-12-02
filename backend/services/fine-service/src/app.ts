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
import { FineRepository } from './repositories/fineRepository';
import { FineService } from './services/fineService';
import { createFineRouter } from './routes/fineRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('fine-service');
  const app = express();

  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'fine-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    const valkeyOk = await valkey.ping();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'fine-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  const repo = new FineRepository(pool);
  const fineService = new FineService(pool, repo);

  app.use('/fines', createFineRouter(fineService, repo));
  app.use(errorHandlerMiddleware(logger));

  return { app, logger, fineService };
}
