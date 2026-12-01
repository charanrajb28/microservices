import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validateBody } from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { UserService } from '../services/userService';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(2).max(255),
  usnOrEmployeeId: z.string().min(3).max(64),
  role: z.enum([UserRole.STUDENT, UserRole.FACULTY]).default(UserRole.STUDENT),
  department: z.string().max(128).optional(),
  phone: z.string().max(32).optional(),
  semester: z.number().int().min(1).max(12).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export function createAuthRouter(userService: UserService): Router {
  const router = Router();

  router.post(
    '/register',
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const result = await userService.registerMember(req.body, req.correlationId);
      res.status(201).json({ success: true, data: result });
    })
  );

  router.post(
    '/login',
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const result = await userService.login(
        req.body.email,
        req.body.password,
        req.correlationId
      );
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/refresh',
    validateBody(refreshSchema),
    asyncHandler(async (req, res) => {
      const result = await userService.refreshAccessToken(req.body.refreshToken);
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/logout',
    asyncHandler(async (req, res) => {
      await userService.logout(req.body?.refreshToken, req.user?.sub);
      res.json({ success: true, data: { loggedOut: true } });
    })
  );

  return router;
}
