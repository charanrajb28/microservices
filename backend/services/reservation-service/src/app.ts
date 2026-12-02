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
import { ReservationRepository } from './repositories/reservationRepository';
import { ReservationService } from './services/reservationService';
import { createReservationRouter } from './routes/reservationRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('reservation-service');
  const app = express();

  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'reservation-service',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    const valkeyOk = await valkey.ping();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'reservation-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  const bookClient = new ServiceHttpClient({
    baseUrl: config.bookServiceUrl,
    serviceName: 'book-service',
    logger,
  });

  const repo = new ReservationRepository(pool);
  const reservationService = new ReservationService(pool, repo, valkey, bookClient, logger);

  app.use('/reservations', createReservationRouter(reservationService, repo));
  app.use(errorHandlerMiddleware(logger));

  return { app, logger, reservationService };
}
