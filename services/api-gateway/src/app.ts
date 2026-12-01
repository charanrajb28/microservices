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
      origin: config.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-Id'],
      exposedHeaders: ['X-Correlation-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(correlationIdMiddleware);
  app.use(requestLoggerMiddleware(logger));

  // Health & Readiness endpoints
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

  // Auth routes -> User Service
  app.use(
    '/api/auth',
    createServiceProxy(config.services.user, 'user-service', '/api/auth', '/auth', logger)
  );

  // User routes -> User Service
  app.use(
    '/api/users',
    authenticateJwt,
    createServiceProxy(config.services.user, 'user-service', '/api/users', '/users', logger)
  );

  // Book routes -> Book Service (public read, librarian/admin write)
  app.use(
    '/api/books',
    optionalJwt,
    (req, res, next) => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
        return authenticateJwt(req, res, (err) => {
          if (err) return next(err);
          return authorizeRoles(UserRole.LIBRARIAN, UserRole.ADMIN)(req, res, next);
        });
      }
      next();
    },
    createServiceProxy(config.services.book, 'book-service', '/api/books', '/books', logger)
  );

  // Borrowing routes -> Borrowing Service
  app.use(
    '/api/borrowing',
    authenticateJwt,
    createServiceProxy(
      config.services.borrowing,
      'borrowing-service',
      '/api/borrowing',
      '/borrowing',
      logger
    )
  );

  // Reservation routes -> Reservation Service
  app.use(
    '/api/reservations',
    authenticateJwt,
    createServiceProxy(
      config.services.reservation,
      'reservation-service',
      '/api/reservations',
      '/reservations',
      logger
    )
  );

  // Fine routes -> Fine Service
  app.use(
    '/api/fines',
    authenticateJwt,
    createServiceProxy(config.services.fine, 'fine-service', '/api/fines', '/fines', logger)
  );

  // Notification routes -> Notification Service
  app.use(
    '/api/notifications',
    authenticateJwt,
    createServiceProxy(
      config.services.notification,
      'notification-service',
      '/api/notifications',
      '/notifications',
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
