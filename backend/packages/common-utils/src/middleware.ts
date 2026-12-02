import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { StructuredLogger } from '@college-library/logger';
import { ApiResponse, JwtPayload, UserRole } from '@college-library/shared-types';
import { AppError, ForbiddenError, UnauthorizedError, ValidationError } from './errors';

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
  correlationId?: string;
}

export function correlationIdMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const existing = req.headers['x-correlation-id'];
  const correlationId =
    typeof existing === 'string' && existing.trim().length > 0
      ? existing.trim()
      : crypto.randomUUID();

  req.headers['x-correlation-id'] = correlationId;
  req.correlationId = correlationId;
  res.setHeader('x-correlation-id', correlationId);
  next();
}

export function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(new ValidationError('Invalid request body', formatZodError(result.error)));
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(new ValidationError('Invalid query parameters', formatZodError(result.error)));
    }
    req.query = result.data as unknown as Request['query'];
    next();
  };
}

function formatZodError(err: ZodError) {
  return err.errors.map((e) => ({
    path: e.path.join('.'),
    message: e.message,
  }));
}

export function extractGatewayUserMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const userId = req.headers['x-user-id'] as string | undefined;
  const email = req.headers['x-user-email'] as string | undefined;
  const rolesHeader = req.headers['x-user-roles'] as string | undefined;
  const usn = req.headers['x-user-usn'] as string | undefined;

  if (userId && email && rolesHeader) {
    req.user = {
      sub: userId,
      email,
      roles: rolesHeader.split(',').map((r) => r.trim() as UserRole),
      usnOrEmployeeId: usn,
    };
  }
  next();
}

export function requireInternalSecret(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.path === '/health' || req.path === '/ready') {
    return next();
  }

  const expected = process.env.INTERNAL_SERVICE_SECRET;
  if (!expected) {
    return next();
  }

  const provided = req.headers['x-internal-service-secret'];
  if (provided !== expected) {
    return next(new UnauthorizedError('Invalid or missing internal service secret'));
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication required'));
  }
  next();
}

export function requireRoles(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    const hasRole = req.user.roles.some((r) => allowedRoles.includes(r));
    if (!hasRole) {
      return next(new ForbiddenError(`Requires one of roles: ${allowedRoles.join(', ')}`));
    }
    next();
  };
}

export function errorHandlerMiddleware(logger: StructuredLogger) {
  return (
    err: Error,
    req: AuthenticatedRequest,
    res: Response,
    _next: NextFunction
  ): void => {
    const correlationId = req.correlationId || (req.headers['x-correlation-id'] as string);

    if (err instanceof AppError) {
      logger.warn(err.message, {
        correlationId,
        code: err.code,
        statusCode: err.statusCode,
        path: req.originalUrl,
      });

      const body: ApiResponse = {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
        meta: { correlationId },
      };
      res.status(err.statusCode).json(body);
      return;
    }

    logger.error('Unhandled error', {
      correlationId,
      errorName: err.name,
      errorMessage: err.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
      path: req.originalUrl,
    });

    const body: ApiResponse = {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
      meta: { correlationId },
    };
    res.status(500).json(body);
  };
}
