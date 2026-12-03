import { Router } from 'express';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { PaymentService } from '../services/paymentService';

export function createPaymentRouter(paymentService: PaymentService): Router {
  const router = Router();

  router.get(
    '/stats',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const stats = await paymentService.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/my',
    requireAuth,
    asyncHandler(async (req, res) => {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const payments = await paymentService.getMyPayments(req.user!.sub, limit);
      res.json({ success: true, data: payments });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
      const payments = await paymentService.listAllPayments(limit);
      res.json({ success: true, data: payments });
    })
  );

  return router;
}
