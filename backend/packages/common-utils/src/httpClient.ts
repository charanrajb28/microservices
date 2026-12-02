import { StructuredLogger } from '@college-library/logger';
import { AppError, ServiceUnavailableError } from './errors';

export function normalizeServiceUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export interface HttpClientOptions {
  baseUrl: string;
  serviceName: string;
  timeoutMs?: number;
  logger: StructuredLogger;
  internalSecret?: string;
}

export class ServiceHttpClient {
  private readonly baseUrl: string;
  private readonly serviceName: string;
  private readonly timeoutMs: number;
  private readonly logger: StructuredLogger;
  private readonly internalSecret: string;
  private consecutiveFailures = 0;
  private circuitOpenedAt: number | null = null;
  private readonly failureThreshold = 5;
  private readonly resetTimeoutMs = 15000;

  constructor(options: HttpClientOptions) {
    this.baseUrl = normalizeServiceUrl(options.baseUrl);
    this.serviceName = options.serviceName;
    this.timeoutMs = options.timeoutMs ?? 5000;
    this.logger = options.logger;
    this.internalSecret =
      options.internalSecret ?? process.env.INTERNAL_SERVICE_SECRET ?? 'dev_internal_secret';
  }

  private checkCircuit(): void {
    if (this.circuitOpenedAt !== null) {
      if (Date.now() - this.circuitOpenedAt < this.resetTimeoutMs) {
        throw new ServiceUnavailableError(
          `${this.serviceName} is temporarily unavailable (circuit open)`
        );
      }
      this.circuitOpenedAt = null;
      this.consecutiveFailures = 0;
    }
  }

  private recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenedAt = null;
  }

  private recordFailure(): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold) {
      this.circuitOpenedAt = Date.now();
      this.logger.error(`Circuit breaker opened for ${this.serviceName}`, {
        consecutiveFailures: this.consecutiveFailures,
      });
    }
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options?: {
      body?: unknown;
      correlationId?: string;
      headers?: Record<string, string>;
    }
  ): Promise<T> {
    this.checkCircuit();

    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        'x-internal-service-secret': this.internalSecret,
        ...(options?.correlationId ? { 'x-correlation-id': options.correlationId } : {}),
        ...(options?.headers || {}),
      };

      const response = await fetch(url, {
        method,
        headers,
        body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = { raw: text };
        }
      }

      if (!response.ok) {
        const errPayload = parsed as { error?: { code?: string; message?: string; details?: unknown } };
        if (response.status >= 500) {
          this.recordFailure();
        } else {
          this.recordSuccess();
        }
        throw new AppError(
          response.status,
          errPayload?.error?.code || 'UPSTREAM_ERROR',
          errPayload?.error?.message || `${this.serviceName} responded with ${response.status}`,
          errPayload?.error?.details
        );
      }

      this.recordSuccess();
      return parsed as T;
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      this.recordFailure();
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? `${this.serviceName} request timed out after ${this.timeoutMs}ms`
          : `Failed to reach ${this.serviceName}: ${err instanceof Error ? err.message : String(err)}`;
      this.logger.error(message, { correlationId: options?.correlationId, url });
      throw new ServiceUnavailableError(message);
    } finally {
      clearTimeout(timer);
    }
  }

  get<T = unknown>(path: string, correlationId?: string, headers?: Record<string, string>) {
    return this.request<T>('GET', path, { correlationId, headers });
  }

  post<T = unknown>(
    path: string,
    body?: unknown,
    correlationId?: string,
    headers?: Record<string, string>
  ) {
    return this.request<T>('POST', path, { body, correlationId, headers });
  }

  patch<T = unknown>(
    path: string,
    body?: unknown,
    correlationId?: string,
    headers?: Record<string, string>
  ) {
    return this.request<T>('PATCH', path, { body, correlationId, headers });
  }

  delete<T = unknown>(path: string, correlationId?: string, headers?: Record<string, string>) {
    return this.request<T>('DELETE', path, { correlationId, headers });
  }
}
