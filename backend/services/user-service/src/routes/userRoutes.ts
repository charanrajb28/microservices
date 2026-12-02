import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { AccountStatus, UserRole } from '@college-library/shared-types';
import { UserRepository } from '../repositories/userRepository';
import { UserService } from '../services/userService';

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(255).optional(),
  department: z.string().max(128).optional(),
  phone: z.string().max(32).optional(),
  semester: z.number().int().min(1).max(12).optional(),
  address: z.string().max(500).optional(),
});

const createStaffSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(2).max(255),
  role: z.enum([UserRole.STUDENT, UserRole.FACULTY, UserRole.LIBRARIAN, UserRole.ADMIN]),
  usnOrEmployeeId: z.string().max(64).optional(),
  department: z.string().max(128).optional(),
  phone: z.string().max(32).optional(),
  semester: z.number().int().min(1).max(12).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum([
    AccountStatus.ACTIVE,
    AccountStatus.INACTIVE,
    AccountStatus.SUSPENDED,
  ]),
});

export function createUserRouter(userService: UserService, repo: UserRepository): Router {
  const router = Router();

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await userService.getUserById(req.user!.sub);
      res.json({ success: true, data: user });
    })
  );

  router.patch(
    '/me',
    requireAuth,
    validateBody(updateProfileSchema),
    asyncHandler(async (req, res) => {
      const user = await userService.updateProfile(req.user!.sub, req.body);
      res.json({ success: true, data: user });
    })
  );

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const stats = await repo.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/by-usn/:usn',
    asyncHandler(async (req, res) => {
      const user = await userService.getUserByUsn(String(req.params.usn));
      res.json({ success: true, data: user });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.searchUsers({
        query: req.query.q as string | undefined,
        role: req.query.role as string | undefined,
        status: req.query.status as string | undefined,
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.users,
        meta: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    })
  );

  router.post(
    '/staff',
    requireRoles(UserRole.ADMIN),
    validateBody(createStaffSchema),
    asyncHandler(async (req, res) => {
      const staff = await userService.createStaffAccount(
        req.body,
        req.user!.sub,
        req.correlationId
      );
      res.status(201).json({ success: true, data: staff });
    })
  );

  router.patch(
    '/:id/status',
    requireRoles(UserRole.ADMIN, UserRole.LIBRARIAN),
    validateBody(updateStatusSchema),
    asyncHandler(async (req, res) => {
      const updated = await userService.updateUserStatus(
        String(req.params.id),
        req.body.status,
        req.user!.sub,
        req.correlationId
      );
      res.json({ success: true, data: updated });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const user = await userService.getUserById(String(req.params.id));
      res.json({ success: true, data: user });
    })
  );

  return router;
}
