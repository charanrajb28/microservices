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
import { UserRepository } from './repositories/userRepository';
import { UserService } from './services/userService';
import { createAuthRouter } from './routes/authRoutes';
import { createUserRouter } from './routes/userRoutes';

export function createApp(pool: Pool, valkey: ValkeyClientWrapper) {
  const logger = createLogger('user-service');
  const app = express();

  app.use(express.json());
  app.use(correlationIdMiddleware);
  app.use(requireInternalSecret);
  app.use(extractGatewayUserMiddleware);
  app.use(requestLoggerMiddleware(logger));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'user-service', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    const dbOk = await checkPgHealth(pool);
    const valkeyOk = await valkey.ping();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ready' : 'not_ready',
      service: 'user-service',
      dependencies: { postgres: dbOk ? 'up' : 'down', valkey: valkeyOk ? 'up' : 'degraded' },
    });
  });

  const repo = new UserRepository(pool);
  const userService = new UserService(pool, repo, valkey);

  app.use('/auth', createAuthRouter(userService));
  app.use('/users', createUserRouter(userService, repo));

  app.use(errorHandlerMiddleware(logger));
  return { app, logger };
}
