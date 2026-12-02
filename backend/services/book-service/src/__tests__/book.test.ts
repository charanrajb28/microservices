import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createLogger } from '@college-library/logger';
import { ValkeyClientWrapper } from '@college-library/common-utils';
import { createApp } from '../app';

describe('Book Service', () => {
  const logger = createLogger('book-service-test');
  const mockPool = {} as Pool;
  const valkey = new ValkeyClientWrapper(logger);
  const { app } = createApp(mockPool, valkey);

  it('returns 200 on /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('book-service');
  });

  it('rejects unauthenticated/unauthorized POST /books', async () => {
    const res = await request(app)
      .post('/books')
      .set('x-user-id', 'u1')
      .set('x-user-email', 's@college.edu')
      .set('x-user-roles', 'STUDENT')
      .send({ title: 'Test' });
    expect(res.status).toBe(403);
  });
});
