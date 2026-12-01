import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createLogger } from '@college-library/logger';
import { ValkeyClientWrapper } from '@college-library/common-utils';
import { createApp } from '../app';

describe('Fine Service', () => {
  const logger = createLogger('fine-service-test');
  const mockPool = {} as Pool;
  const valkey = new ValkeyClientWrapper(logger);
  const { app } = createApp(mockPool, valkey);

  it('returns 200 on /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('fine-service');
  });

  it('requires ADMIN role to update fine policies', async () => {
    const res = await request(app)
      .patch('/fines/policies')
      .set('x-user-id', 'u1')
      .set('x-user-email', 'lib@college.edu')
      .set('x-user-roles', 'LIBRARIAN')
      .send({ dailyRate: 10 });
    expect(res.status).toBe(403);
  });
});
