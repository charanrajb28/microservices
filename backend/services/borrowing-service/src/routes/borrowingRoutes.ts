import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { BorrowingRepository } from '../repositories/borrowingRepository';
import { BorrowingService } from '../services/borrowingService';

const issueSchema = z
  .object({
    userId: z.string().uuid().optional(),
    usn: z.string().min(2).optional(),
    accessionNumber: z.string().min(2),
  })
  .refine((d) => d.userId || d.usn, {
    message: 'Either userId or usn is required',
  });

const returnSchema = z.object({
  accessionNumber: z.string().min(2),
});

const updatePolicySchema = z.object({
  maxBooks: z.number().int().min(1).max(50).optional(),
  loanDays: z.number().int().min(1).max(180).optional(),
  maxRenewals: z.number().int().min(0).max(10).optional(),
});

export function createBorrowingRouter(
  borrowingService: BorrowingService,
  repo: BorrowingRepository
): Router {
  const router = Router();

  router.get(
    '/stats',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const stats = await borrowingService.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/policies',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const policies = await repo.listPolicies();
      res.json({ success: true, data: policies });
    })
  );

  router.patch(
    '/policies/:role',
    requireRoles(UserRole.ADMIN),
    validateBody(updatePolicySchema),
    asyncHandler(async (req, res) => {
      const updated = await repo.updatePolicy(req.params.role as UserRole, req.body);
      res.json({ success: true, data: updated });
    })
  );

  router.get(
    '/my',
    requireAuth,
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listRecords({
        userId: req.user!.sub,
        status: req.query.status as string | undefined,
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.records,
        meta: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listRecords({
        userId: req.query.userId as string | undefined,
        status: req.query.status as string | undefined,
        overdueOnly: req.query.overdueOnly === 'true',
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.records,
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
    '/issue',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(issueSchema),
    asyncHandler(async (req, res) => {
      const record = await borrowingService.issueBook(
        req.body,
        req.user!.sub,
        req.correlationId
      );
      res.status(201).json({ success: true, data: record });
    })
  );

  router.post(
    '/return',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(returnSchema),
    asyncHandler(async (req, res) => {
      const result = await borrowingService.returnBook(
        req.body.accessionNumber,
        req.correlationId
      );
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/:id/renew',
    requireAuth,
    asyncHandler(async (req, res) => {
      const record = await borrowingService.renewBook(
        String(req.params.id),
        req.user!.sub,
        req.user!.roles
      );
      res.json({ success: true, data: record });
    })
  );

  return router;
}
