import { Response, NextFunction } from 'express';
import {
  AuthenticatedRequest,
  TooManyRequestsError,
  ValkeyClientWrapper,
} from '@college-library/common-utils';
import { config } from '../config';

const memoryStore = new Map<string, { count: number; resetAt: number }>();

export function createRateLimiter(valkey: ValkeyClientWrapper) {
  const windowSeconds = Math.ceil(config.rateLimitWindowMs / 1000);
  const maxRequests = config.rateLimitMaxRequests;

  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const identifier = req.user?.sub || req.ip || 'anonymous';
    const key = `ratelimit:${identifier}`;

    const valkeyCount = await valkey.incrementWithWindow(key, windowSeconds);
    if (valkeyCount !== null) {
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - valkeyCount)));
      if (valkeyCount > maxRequests) {
        return next(new TooManyRequestsError('Too many requests, please try again later'));
      }
      return next();
    }

    // In-memory fallback if Valkey is unavailable
    const now = Date.now();
    const entry = memoryStore.get(key);
    if (!entry || entry.resetAt <= now) {
      memoryStore.set(key, { count: 1, resetAt: now + config.rateLimitWindowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
      return next();
    }

    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - entry.count)));
    if (entry.count > maxRequests) {
      return next(new TooManyRequestsError('Too many requests, please try again later'));
    }
    next();
  };
}
