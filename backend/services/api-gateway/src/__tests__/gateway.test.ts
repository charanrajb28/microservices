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
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('api-gateway');
    expect(res.headers['x-correlation-id']).toBeDefined();
  });

  it('rejects unauthenticated requests to /api/users/me', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects STUDENT role from creating books on POST /api/books', async () => {
    const token = jwt.sign(
      { sub: 'user-1', email: 'student@college.edu', roles: [UserRole.STUDENT] },
      config.jwtSecret,
      { expiresIn: '5m' }
    );
    const res = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Test Book' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
