import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { FineRepository } from '../repositories/fineRepository';
import { FineService } from '../services/fineService';

const paySchema = z.object({
  method: z.enum(['CASH', 'UPI', 'CARD', 'ONLINE']).default('ONLINE'),
  transactionRef: z.string().max(128).optional(),
});

const waiveSchema = z.object({
  reason: z.string().min(3).max(500),
});

const updatePolicySchema = z.object({
  dailyRate: z.number().min(0).max(1000).optional(),
  graceDays: z.number().int().min(0).max(30).optional(),
  maxFineCap: z.number().min(0).max(10000).optional(),
  currency: z.string().min(3).max(10).optional(),
});

export function createFineRouter(fineService: FineService, repo: FineRepository): Router {
  const router = Router();

  router.get(
    '/policies',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const policy = await repo.getActivePolicy();
      res.json({ success: true, data: policy });
    })
  );

  router.patch(
    '/policies',
    requireRoles(UserRole.ADMIN),
    validateBody(updatePolicySchema),
    asyncHandler(async (req, res) => {
      const updated = await repo.updateActivePolicy(req.body);
      res.json({ success: true, data: updated });
    })
  );

  router.get(
    '/reports',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const reports = await repo.getReports();
      res.json({ success: true, data: reports });
    })
  );

  router.get(
    '/my',
    requireAuth,
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listFines({
        userId: req.user!.sub,
        status: req.query.status as string | undefined,
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.fines,
        meta: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
      });
    })
  );

  router.get(
    '/my/summary',
    requireAuth,
    asyncHandler(async (req, res) => {
      const summary = await repo.getUserSummary(req.user!.sub);
      res.json({ success: true, data: summary });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listFines({
        userId: req.query.userId as string | undefined,
        status: req.query.status as string | undefined,
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.fines,
        meta: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
      });
    })
  );

  router.post(
    '/:id/pay',
    requireAuth,
    validateBody(paySchema),
    asyncHandler(async (req, res) => {
      const result = await fineService.payFine(
        String(req.params.id),
        req.user!.sub,
        req.user!.roles,
        req.body,
        req.correlationId
      );
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/:id/waive',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(waiveSchema),
    asyncHandler(async (req, res) => {
      const waived = await fineService.waiveFine(
        String(req.params.id),
        req.user!.sub,
        req.body.reason
      );
      res.json({ success: true, data: waived });
    })
  );

  return router;
}
