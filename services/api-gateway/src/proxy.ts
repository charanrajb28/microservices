import { Response, NextFunction } from 'express';
import { StructuredLogger } from '@college-library/logger';
import { AuthenticatedRequest, ServiceUnavailableError } from '@college-library/common-utils';
import { config } from './config';

export function createServiceProxy(
  targetBaseUrl: string,
  serviceName: string,
  pathPrefixToStrip: string,
  targetPrefix: string,
  logger: StructuredLogger
) {
  const cleanBase = targetBaseUrl.replace(/\/+$/, '');

  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const suffix = req.originalUrl.startsWith(pathPrefixToStrip)
      ? req.originalUrl.slice(pathPrefixToStrip.length)
      : req.originalUrl;

    const targetUrl = `${cleanBase}${targetPrefix}${suffix}`;
    const correlationId = req.correlationId || (req.headers['x-correlation-id'] as string);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        'x-internal-service-secret': config.internalServiceSecret,
        ...(correlationId ? { 'x-correlation-id': correlationId } : {}),
      };

      if (req.user) {
        headers['x-user-id'] = req.user.sub;
        headers['x-user-email'] = req.user.email;
        headers['x-user-roles'] = req.user.roles.join(',');
        if (req.user.usnOrEmployeeId) {
          headers['x-user-usn'] = req.user.usnOrEmployeeId;
        }
      }

      const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
      const upstreamRes = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: hasBody && req.body !== undefined ? JSON.stringify(req.body) : undefined,
        signal: controller.signal,
      });

      const contentType = upstreamRes.headers.get('content-type') || 'application/json';
      const bodyText = await upstreamRes.text();

      res.status(upstreamRes.status);
      res.setHeader('content-type', contentType);
      if (correlationId) {
        res.setHeader('x-correlation-id', correlationId);
      }
      res.send(bodyText);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? `${serviceName} timed out`
          : `Failed to reach ${serviceName}`;
      logger.error(msg, {
        correlationId,
        targetUrl,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      next(new ServiceUnavailableError(msg));
    } finally {
      clearTimeout(timer);
    }
  };
}
