import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { UserRole } from '@college-library/shared-types';
import { createApp } from '../app';
import { config } from '../config';

describe('API Gateway', () => {
  const { app } = createApp();

  it('returns 200 on /health with correlation ID header', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.service).toBe('api-gateway');
    expect(res.headers['x-correlation-id']).toBeDefined();
  });

  it('rejects unauthenticated requests to /api/users/me', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects CUSTOMER role from creating events on POST /api/events', async () => {
    const token = jwt.sign(
      { sub: 'user-1', email: 'customer@example.com', roles: [UserRole.CUSTOMER] },
      config.jwtSecret,
      { expiresIn: '5m' }
    );

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Unauthorized Show' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
