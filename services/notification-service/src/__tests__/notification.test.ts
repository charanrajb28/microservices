import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createLogger } from '@college-library/logger';
import { ValkeyClientWrapper } from '@college-library/common-utils';
import { createApp } from '../app';

describe('Notification Service', () => {
  const logger = createLogger('notification-service-test');
  const mockPool = {} as Pool;
  const valkey = new ValkeyClientWrapper(logger);
  const { app } = createApp(mockPool, valkey);

  it('returns 200 on /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('notification-service');
  });

  it('requires authentication on /notifications/my', async () => {
    const res = await request(app).get('/notifications/my');
    expect(res.status).toBe(401);
  });
});
