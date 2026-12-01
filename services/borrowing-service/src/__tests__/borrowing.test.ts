import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Pool } from 'pg';
import { createLogger } from '@college-library/logger';
import { ValkeyClientWrapper } from '@college-library/common-utils';
import { createApp } from '../app';

describe('Borrowing Service', () => {
  const logger = createLogger('borrowing-service-test');
  const mockPool = {} as Pool;
  const valkey = new ValkeyClientWrapper(logger);
  const { app } = createApp(mockPool, valkey);

  it('returns 200 on /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('borrowing-service');
  });

  it('requires LIBRARIAN or ADMIN role for /borrowing/issue', async () => {
    const res = await request(app)
      .post('/borrowing/issue')
      .set('x-user-id', 'u1')
      .set('x-user-email', 's@college.edu')
      .set('x-user-roles', 'STUDENT')
      .send({ usn: '1RV21CS001', accessionNumber: 'ACC-2026-001001' });
    expect(res.status).toBe(403);
  });
});
