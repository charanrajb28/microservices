import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { ReservationRepository } from '../repositories/reservationRepository';
import { ReservationService } from '../services/reservationService';

const createReservationSchema = z.object({
  bookId: z.string().uuid(),
});

export function createReservationRouter(
  reservationService: ReservationService,
  repo: ReservationRepository
): Router {
  const router = Router();

  router.get(
    '/my',
    requireAuth,
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listReservations({
        userId: req.user!.sub,
        status: req.query.status as string | undefined,
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.reservations,
        meta: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
      });
    })
  );

  router.get(
    '/',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listReservations({
        userId: req.query.userId as string | undefined,
        bookId: req.query.bookId as string | undefined,
        status: req.query.status as string | undefined,
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.reservations,
        meta: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
      });
    })
  );

  router.post(
    '/',
    requireAuth,
    validateBody(createReservationSchema),
    asyncHandler(async (req, res) => {
      const created = await reservationService.createReservation(
        req.user!.sub,
        req.user!.email,
        req.body.bookId,
        req.correlationId
      );
      res.status(201).json({ success: true, data: created });
    })
  );

  router.post(
    '/:id/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const updated = await reservationService.cancelReservation(
        String(req.params.id),
        req.user!.sub,
        req.user!.roles
      );
      res.json({ success: true, data: updated });
    })
  );

  router.post(
    '/:id/fulfill',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const updated = await reservationService.fulfillReservation(String(req.params.id));
      res.json({ success: true, data: updated });
    })
  );

  return router;
}
