import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { BookingService } from '../services/bookingService';

const createBookingSchema = z.object({
  showId: z.string().uuid(),
  seatIds: z.array(z.string().uuid()).min(1).max(10),
  simulateOutcome: z.enum(['SUCCESS', 'FAIL']).optional(),
  paymentVerified: z.boolean().optional(),
});

export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.get(
    '/stats',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (_req, res) => {
      const stats = await bookingService.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/my',
    requireAuth,
    asyncHandler(async (req, res) => {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const bookings = await bookingService.getMyBookings(req.user!.sub, limit);
      res.json({ success: true, data: bookings });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
      const bookings = await bookingService.listAllBookings(limit);
      res.json({ success: true, data: bookings });
    })
  );

  router.post(
    '/',
    requireAuth,
    validateBody(createBookingSchema),
    asyncHandler(async (req, res) => {
      const booking = await bookingService.createBooking(
        req.body,
        { sub: req.user!.sub, email: req.user!.email },
        req.correlationId
      );
      res.status(201).json({ success: true, data: booking });
    })
  );

  router.get(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const booking = await bookingService.getBookingById(
        String(req.params.id),
        req.user!.sub,
        req.user!.roles
      );
      res.json({ success: true, data: booking });
    })
  );

  router.post(
    '/:id/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const booking = await bookingService.cancelByUser(
        String(req.params.id),
        req.user!.sub,
        req.user!.roles,
        req.correlationId
      );
      res.json({ success: true, data: booking });
    })
  );

  return router;
}
