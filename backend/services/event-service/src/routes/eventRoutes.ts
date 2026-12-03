import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { ShowStatus, UserRole } from '@college-library/shared-types';
import { EventService } from '../services/eventService';

const createShowSchema = z.object({
  title: z.string().min(2).max(255),
  description: z.string().max(1000).optional(),
  category: z.string().max(64).optional(),
  venue: z.string().min(2).max(255),
  city: z.string().max(128).optional(),
  showTime: z.string().min(1),
  price: z.number().positive(),
  currency: z.string().max(10).optional(),
  rows: z.number().int().min(1).max(12).optional(),
  seatsPerRow: z.number().int().min(2).max(20).optional(),
});

const statusSchema = z.object({
  status: z.enum([
    ShowStatus.UPCOMING,
    ShowStatus.ON_SALE,
    ShowStatus.CANCELLED,
    ShowStatus.COMPLETED,
  ]),
});

const seatIdsSchema = z.object({
  seatIds: z.array(z.string().uuid()).min(1).max(10),
});

const verifyLockSchema = z.object({
  userId: z.string().uuid(),
  seatIds: z.array(z.string().uuid()).min(1).max(10),
});

export function createEventRouter(eventService: EventService): Router {
  const router = Router();

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const stats = await eventService.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const shows = await eventService.listShows(
        req.query.q as string | undefined,
        req.query.category as string | undefined
      );
      res.json({ success: true, data: shows });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const result = await eventService.getShowWithSeats(String(req.params.id));
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/',
    requireRoles(UserRole.ADMIN),
    validateBody(createShowSchema),
    asyncHandler(async (req, res) => {
      const result = await eventService.createShow(req.body);
      res.status(201).json({ success: true, data: result });
    })
  );

  router.patch(
    '/:id/status',
    requireRoles(UserRole.ADMIN),
    validateBody(statusSchema),
    asyncHandler(async (req, res) => {
      const result = await eventService.updateShowStatus(String(req.params.id), req.body.status);
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/:id/lock',
    requireAuth,
    validateBody(seatIdsSchema),
    asyncHandler(async (req, res) => {
      const result = await eventService.lockSeats(
        String(req.params.id),
        req.body.seatIds,
        req.user!.sub
      );
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/:id/unlock',
    requireAuth,
    validateBody(seatIdsSchema),
    asyncHandler(async (req, res) => {
      const result = await eventService.unlockSeats(
        String(req.params.id),
        req.body.seatIds,
        req.user!.sub
      );
      res.json({ success: true, data: result });
    })
  );

  // Internal verification endpoint called by booking-service
  router.post(
    '/:id/verify-lock',
    validateBody(verifyLockSchema),
    asyncHandler(async (req, res) => {
      const result = await eventService.verifyLocksForCheckout(
        String(req.params.id),
        req.body.seatIds,
        req.body.userId
      );
      res.json({ success: true, data: result });
    })
  );

  return router;
}
