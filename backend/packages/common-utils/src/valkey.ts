import Redis from 'ioredis';
import { StructuredLogger } from '@college-library/logger';

export class ValkeyClientWrapper {
  private client: Redis | null = null;
  private isConnected = false;
  private readonly logger: StructuredLogger;

  constructor(logger: StructuredLogger, url?: string) {
    this.logger = logger;
    const valkeyUrl = url || process.env.VALKEY_URL;
    if (!valkeyUrl) {
      this.logger.warn('VALKEY_URL not set; running without Valkey cache');
      return;
    }

    const useTls = process.env.VALKEY_TLS === 'true' || valkeyUrl.startsWith('rediss://');

    this.client = new Redis(valkeyUrl, {
      tls: useTls ? { rejectUnauthorized: false } : undefined,
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 5) return null;
        return Math.min(times * 250, 2000);
      },
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      this.logger.info('Valkey connection ready');
    });

    this.client.on('error', (err) => {
      this.isConnected = false;
      this.logger.warn('Valkey connection error (degrading gracefully)', {
        errorMessage: err.message,
      });
    });

    this.client.on('close', () => {
      this.isConnected = false;
    });
  }

  async connect(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.connect();
    } catch (err) {
      this.logger.warn('Valkey initial connect failed (degrading gracefully)', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async disconnect(): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  async ping(): Promise<boolean> {
    if (!this.client || !this.isConnected) return false;
    try {
      const res = await this.client.ping();
      return res === 'PONG';
    } catch {
      return false;
    }
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (!this.client || !this.isConnected) return null;
    try {
      const val = await this.client.get(key);
      if (!val) return null;
      return JSON.parse(val) as T;
    } catch (err) {
      this.logger.warn('Valkey getJson failed', {
        key,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!this.client || !this.isConnected) return;
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      this.logger.warn('Valkey setJson failed', {
        key,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client || !this.isConnected) return;
    try {
      await this.client.del(key);
    } catch (err) {
      this.logger.warn('Valkey del failed', {
        key,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async delByPrefix(prefix: string): Promise<void> {
    if (!this.client || !this.isConnected) return;
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch (err) {
      this.logger.warn('Valkey delByPrefix failed', {
        prefix,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  /**
   * Atomic distributed lock using SET NX EX.
   * Returns true if lock acquired, false if already held.
   * If Valkey is unavailable, returns true so core Postgres transactions still proceed.
   */
  async acquireLock(lockKey: string, lockValue: string, ttlSeconds: number): Promise<boolean> {
    if (!this.client || !this.isConnected) return true;
    const script = `
      local cur = redis.call("get", KEYS[1])
      if (not cur) or (cur == ARGV[1]) then
        redis.call("set", KEYS[1], ARGV[1], "EX", tonumber(ARGV[2]))
        return 1
      else
        return 0
      end
    `;
    try {
      const res = await this.client.eval(script, 1, lockKey, lockValue, String(ttlSeconds));
      return Number(res) === 1;
    } catch (err) {
      this.logger.warn('Valkey acquireLock failed; falling back to DB locking', {
        lockKey,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      return true;
    }
  }

  async releaseLock(lockKey: string, lockValue: string): Promise<void> {
    if (!this.client || !this.isConnected) return;
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    try {
      await this.client.eval(script, 1, lockKey, lockValue);
    } catch (err) {
      this.logger.warn('Valkey releaseLock failed', {
        lockKey,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async incrementWithWindow(key: string, windowSeconds: number): Promise<number | null> {
    if (!this.client || !this.isConnected) return null;
    try {
      const multi = this.client.multi();
      multi.incr(key);
      multi.expire(key, windowSeconds, 'NX');
      const results = await multi.exec();
      if (!results || !results[0]) return null;
      return Number(results[0][1]);
    } catch {
      return null;
    }
  }
}
