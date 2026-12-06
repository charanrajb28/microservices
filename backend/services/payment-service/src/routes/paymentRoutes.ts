import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { PaymentService } from '../services/paymentService';

const gatewayConfigSchema = z.object({
  baseUrl: z.string().url().optional(),
  apiKey: z.string().min(6),
  accountNumber: z.string().min(3).max(128),
  merchantName: z.string().min(2).max(255).optional(),
  webhookSecret: z.string().optional(),
});

const createIntentSchema = z.object({
  amount: z.number().positive(),
  description: z.string().min(2).max(255),
});

export function createPaymentRouter(paymentService: PaymentService): Router {
  const router = Router();

  router.get(
    '/gateway/status',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const status = await paymentService.getGatewayStatus();
      res.json({ success: true, data: status });
    })
  );

  router.get(
    '/gateway/config',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const cfg = await paymentService.getGatewayConfigForAdmin();
      res.json({ success: true, data: cfg });
    })
  );

  router.put(
    '/gateway/config',
    requireRoles(UserRole.ADMIN),
    validateBody(gatewayConfigSchema),
    asyncHandler(async (req, res) => {
      const cfg = await paymentService.saveGatewayConfig(req.body);
      res.json({ success: true, data: cfg });
    })
  );

  router.delete(
    '/gateway/config',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const result = await paymentService.disconnectGateway();
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/checkout/intent',
    requireAuth,
    validateBody(createIntentSchema),
    asyncHandler(async (req, res) => {
      const intent = await paymentService.createYbeVaultIntent(req.body);
      res.status(201).json({ success: true, data: intent });
    })
  );

  router.get(
    '/checkout/verify/:intentId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const verification = await paymentService.verifyYbeVaultIntent(
        String(req.params.intentId)
      );
      res.json({ success: true, data: verification });
    })
  );

  router.post(
    '/webhook/ybevault',
    asyncHandler(async (req, res) => {
      const signature =
        (req.headers['x-ybevault-signature'] as string | undefined) ||
        (req.headers['x-webhook-signature'] as string | undefined) ||
        (req.headers['x-signature'] as string | undefined);
      const result = await paymentService.handleYbeVaultWebhook(req.body, signature);
      res.json({ success: true, data: result });
    })
  );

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
