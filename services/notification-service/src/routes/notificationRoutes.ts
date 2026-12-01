import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  NotFoundError,
  requireAuth,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { UserRole } from '@college-library/shared-types';
import { NotificationRepository } from '../repositories/notificationRepository';
import { NotificationService } from '../services/notificationService';

const announcementSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1),
  title: z.string().min(2).max(255),
  message: z.string().min(2).max(2000),
});

export function createNotificationRouter(
  notificationService: NotificationService,
  repo: NotificationRepository
): Router {
  const router = Router();

  router.get(
    '/my',
    requireAuth,
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listByUser(req.user!.sub, page, limit);
      res.json({
        success: true,
        data: result.notifications,
        meta: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
      });
    })
  );

  router.patch(
    '/:id/read',
    requireAuth,
    asyncHandler(async (req, res) => {
      const updated = await repo.markAsRead(req.params.id, req.user!.sub);
      if (!updated) throw new NotFoundError('Notification not found');
      res.json({ success: true, data: updated });
    })
  );

  router.post(
    '/announcements',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(announcementSchema),
    asyncHandler(async (req, res) => {
      for (const userId of req.body.userIds) {
        await notificationService.dispatch({
          userId,
          title: req.body.title,
          message: req.body.message,
          type: 'ANNOUNCEMENT',
        });
      }
      res.status(201).json({ success: true, data: { sentCount: req.body.userIds.length } });
    })
  );

  return router;
}
