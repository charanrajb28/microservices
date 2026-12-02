import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validateBody } from '@college-library/common-utils';
import { UserService } from '../services/userService';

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
