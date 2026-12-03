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
} from '@college-library/common-utils';
import { config } from './config';
import { BookingService } from './services/bookingService';
import { createBookingRouter } from './routes/bookingRoutes';

export function createApp(pool: Pool) {
  const logger = createLogger('booking-service');
  const eventClient = new ServiceHttpClient({
    baseUrl: config.eventServiceUrl,
    serviceName: 'event-service',
    logger,
  });
  const bookingService = new BookingService(pool, eventClient);

  const app = express();
  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'booking-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'booking-service',
      dependencies: { postgres: dbOk ? 'up' : 'down' },
    });
  });

  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);

  app.use('/bookings', createBookingRouter(bookingService));

  app.use(errorHandlerMiddleware(logger));

  return { app, logger, bookingService };
}
