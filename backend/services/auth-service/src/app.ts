import express from 'express';
import { Pool } from 'pg';
import { createLogger, requestLoggerMiddleware } from '@college-library/logger';
import {
  checkPgHealth,
  correlationIdMiddleware,
  errorHandlerMiddleware,
  extractGatewayUserMiddleware,
  requireInternalSecret,
} from '@college-library/common-utils';
import { AuthService } from './services/authService';
import { createAuthRouter } from './routes/authRoutes';
import { createUserRouter } from './routes/userRoutes';

export function createApp(pool: Pool) {
  const logger = createLogger('auth-service');
  const authService = new AuthService(pool);

  const app = express();
  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'auth-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'auth-service',
      dependencies: { postgres: dbOk ? 'up' : 'down' },
    });
  });

  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);

  app.use('/auth', createAuthRouter(authService));
  app.use('/users', createUserRouter(authService));

  app.use(errorHandlerMiddleware(logger));

  return { app, logger };
}
