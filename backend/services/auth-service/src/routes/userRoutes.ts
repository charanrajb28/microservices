import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { AuthService } from '../services/authService';

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(255),
  role: z.enum([UserRole.CUSTOMER, UserRole.ADMIN]).default(UserRole.CUSTOMER),
  phone: z.string().max(32).optional(),
});

export function createUserRouter(authService: AuthService): Router {
  const router = Router();

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await authService.getUserById(req.user!.sub);
      res.json({ success: true, data: user });
    })
  );

  router.get(
    '/stats',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const stats = await authService.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
      const users = await authService.listUsers(limit);
      res.json({ success: true, data: users });
    })
  );

  router.post(
    '/',
    requireRoles(UserRole.ADMIN),
    validateBody(createUserSchema),
    asyncHandler(async (req, res) => {
      const user = await authService.createUserWithRole(req.body);
      res.status(201).json({ success: true, data: user });
    })
  );

  return router;
}
