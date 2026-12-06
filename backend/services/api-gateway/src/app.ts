import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createLogger, requestLoggerMiddleware } from '@college-library/logger';
import {
  correlationIdMiddleware,
  errorHandlerMiddleware,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { config } from './config';
import { authenticateJwt, authorizeRoles, optionalJwt } from './middleware/auth';
import { createRateLimiter } from './middleware/rateLimit';
import { createServiceProxy } from './proxy';

export function createApp(valkey?: ValkeyClientWrapper) {
  const logger = createLogger('api-gateway');
  const valkeyClient = valkey ?? new ValkeyClientWrapper(logger);

  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: true,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-Id'],
      exposedHeaders: ['X-Correlation-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(correlationIdMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'api-gateway',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/ready', async (_req, res) => {
    const valkeyOk = await valkeyClient.ping();
    res.json({
      status: 'ready',
      service: 'api-gateway',
      dependencies: {
        valkey: valkeyOk ? 'up' : 'degraded',
      },
    });
  });

  const rateLimiter = createRateLimiter(valkeyClient);
  app.use('/api', rateLimiter);

  // Auth routes -> Auth Service
  app.use(
    '/api/auth',
    createServiceProxy(config.services.auth, 'auth-service', '/api/auth', '/auth', logger)
  );

  // User routes -> Auth Service
  app.use(
    '/api/users',
    authenticateJwt,
    createServiceProxy(config.services.auth, 'auth-service', '/api/users', '/users', logger)
  );

  // Event & Seat-Lock routes -> Event Service
  // Public GET; authenticated POST /events/:id/lock|unlock; ADMIN only for show creation/updates
  app.use(
    '/api/events',
    optionalJwt,
    (req, res, next) => {
      const method = req.method.toUpperCase();
      if (method === 'GET') {
        return next();
      }
      if (req.path.endsWith('/lock') || req.path.endsWith('/unlock')) {
        return authenticateJwt(req, res, next);
      }
      return authenticateJwt(req, res, (err) => {
        if (err) return next(err);
        return authorizeRoles(UserRole.ADMIN)(req, res, next);
      });
    },
    createServiceProxy(config.services.event, 'event-service', '/api/events', '/events', logger)
  );

  // Booking routes -> Booking Service
  app.use(
    '/api/bookings',
    authenticateJwt,
    createServiceProxy(
      config.services.booking,
      'booking-service',
      '/api/bookings',
      '/bookings',
      logger
    )
  );

  // Payment routes -> Payment Service (exempt YbeVault webhook from user JWT)
  app.use(
    '/api/payments',
    (req, res, next) => {
      if (req.method.toUpperCase() === 'POST' && req.path === '/webhook/ybevault') {
        return next();
      }
      return authenticateJwt(req, res, next);
    },
    createServiceProxy(
      config.services.payment,
      'payment-service',
      '/api/payments',
      '/payments',
      logger
    )
  );

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  app.use(errorHandlerMiddleware(logger));

  return { app, logger, valkeyClient };
}
