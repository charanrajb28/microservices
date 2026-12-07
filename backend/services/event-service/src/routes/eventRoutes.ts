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
  venue: z.string().min(2).max(255).optional(),
  city: z.string().max(128).optional(),
  screenId: z.string().uuid().optional(),
  showTime: z.string().min(1),
  price: z.number().positive(),
  currency: z.string().max(10).optional(),
  rows: z.number().int().min(1).max(12).optional(),
  seatsPerRow: z.number().int().min(2).max(20).optional(),
});

const createTheaterSchema = z.object({
  name: z.string().min(2).max(255),
  city: z.string().min(2).max(128),
  address: z.string().max(500).optional(),
});

const createScreenSchema = z.object({
  name: z.string().min(1).max(128),
  screenType: z.string().max(64).optional(),
  rows: z.number().int().min(1).max(12).optional(),
  seatsPerRow: z.number().int().min(2).max(20).optional(),
  seats: z
    .array(
      z.object({
        gridRow: z.number().int().min(1).max(20).optional(),
        gridCol: z.number().int().min(1).max(30).optional(),
        rowLabel: z.string().min(1).max(8),
        seatNumber: z.number().int().min(1).max(30),
        seatCode: z.string().min(1).max(16),
        tier: z.string().min(1).max(32),
      })
    )
    .optional(),
});

const createCatalogSchema = z.object({
  title: z.string().min(2).max(255),
  showType: z.string().min(2).max(64).optional(),
  category: z.string().min(2).max(64).optional(),
  language: z.string().min(2).max(64).optional(),
  durationMinutes: z.number().int().min(10).max(600).optional(),
  description: z.string().max(1000).optional(),
});

const catalogStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'ARCHIVED']),
});

const createWeeklySlotsSchema = z.object({
  catalogShowId: z.string().uuid(),
  screenId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  days: z.number().int().min(1).max(7).optional(),
  timeSlots: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(8),
  classPrices: z.record(z.string(), z.number().positive()),
  currency: z.string().max(10).optional(),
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
    '/catalog',
    asyncHandler(async (req, res) => {
      const status = req.query.status as string | undefined;
      const items = await eventService.listCatalogShows(status);
      res.json({ success: true, data: items });
    })
  );

  router.post(
    '/catalog',
    requireRoles(UserRole.ADMIN),
    validateBody(createCatalogSchema),
    asyncHandler(async (req, res) => {
      const item = await eventService.createCatalogShow(req.body);
      res.status(201).json({ success: true, data: item });
    })
  );

  router.patch(
    '/catalog/:catalogId/status',
    requireRoles(UserRole.ADMIN),
    validateBody(catalogStatusSchema),
    asyncHandler(async (req, res) => {
      const item = await eventService.updateCatalogStatus(
        String(req.params.catalogId),
        req.body.status
      );
      res.json({ success: true, data: item });
    })
  );

  router.post(
    '/theaters/:theaterId/slots',
    requireRoles(UserRole.ADMIN),
    validateBody(createWeeklySlotsSchema),
    asyncHandler(async (req, res) => {
      const result = await eventService.createWeeklySlots(
        String(req.params.theaterId),
        req.body
      );
      res.status(201).json({ success: true, data: result });
    })
  );

  router.delete(
    '/catalog/:catalogId',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const result = await eventService.deleteCatalogShow(String(req.params.catalogId));
      res.json({ success: true, data: result });
    })
  );

  router.get(
    '/theaters',
    asyncHandler(async (_req, res) => {
      const theaters = await eventService.listTheaters();
      res.json({ success: true, data: theaters });
    })
  );

  router.get(
    '/theaters/:theaterId',
    asyncHandler(async (req, res) => {
      const theater = await eventService.getTheaterById(String(req.params.theaterId));
      res.json({ success: true, data: theater });
    })
  );

  router.post(
    '/theaters',
    requireRoles(UserRole.ADMIN),
    validateBody(createTheaterSchema),
    asyncHandler(async (req, res) => {
      const theater = await eventService.createTheater(req.body);
      res.status(201).json({ success: true, data: theater });
    })
  );

  router.post(
    '/theaters/:theaterId/screens',
    requireRoles(UserRole.ADMIN),
    validateBody(createScreenSchema),
    asyncHandler(async (req, res) => {
      const screen = await eventService.createScreen(
        String(req.params.theaterId),
        req.body
      );
      res.status(201).json({ success: true, data: screen });
    })
  );

  router.get(
    '/theaters/:theaterId/screens/:screenId',
    asyncHandler(async (req, res) => {
      const result = await eventService.getScreenWithSeats(
        String(req.params.theaterId),
        String(req.params.screenId)
      );
      res.json({ success: true, data: result });
    })
  );

  router.put(
    '/theaters/:theaterId/screens/:screenId',
    requireRoles(UserRole.ADMIN),
    validateBody(createScreenSchema),
    asyncHandler(async (req, res) => {
      const screen = await eventService.updateScreen(
        String(req.params.theaterId),
        String(req.params.screenId),
        req.body
      );
      res.json({ success: true, data: screen });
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

  router.delete(
    '/:id',
    requireRoles(UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const result = await eventService.deleteShow(String(req.params.id));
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

  router.post(
    '/:id/confirm-seats',
    validateBody(verifyLockSchema),
    asyncHandler(async (req, res) => {
      await eventService.markSeatsBooked(
        String(req.params.id),
        req.body.seatIds,
        req.body.userId
      );
      res.json({ success: true, data: { booked: true } });
    })
  );

  return router;
}
