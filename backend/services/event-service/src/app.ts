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
import { EventService } from './services/eventService';
import { createEventRouter } from './routes/eventRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('event-service');
  const eventService = new EventService(pool, valkey);

  const app = express();
  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'event-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const [dbOk, valkeyOk] = await Promise.all([checkPgHealth(pool), valkey.ping()]);
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'event-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);

  app.use('/events', createEventRouter(eventService));

  app.use(errorHandlerMiddleware(logger));

  return { app, logger, eventService };
}
