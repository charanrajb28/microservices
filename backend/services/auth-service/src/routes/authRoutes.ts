import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validateBody } from '@college-library/common-utils';
import { AuthService } from '../services/authService';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(255),
  phone: z.string().max(32).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();

  router.post(
    '/register',
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.registerCustomer(req.body);
      res.status(201).json({ success: true, data: result });
    })
  );

  router.post(
    '/login',
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.login(req.body.email, req.body.password);
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/refresh',
    validateBody(refreshSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.refresh(req.body.refreshToken);
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/logout',
    asyncHandler(async (req, res) => {
      await authService.logout(req.body?.refreshToken, req.user?.sub);
      res.json({ success: true, data: { loggedOut: true } });
    })
  );

  return router;
}
